"""Unit tests for the story-store service. Temp DB, no network, CI-runnable.

Covers every required case from the brief:
- insert + read-back
- duplicate-skip (sim > 0.95 at same intensity + model)
- cross-model ineligibility
- intensity filter in /stories/closest
- SQL-injection safety (store '; DROP TABLE and read back intact)
- 401 on missing/bad key
- 400 on oversize body / wrong embedding length
- /health leaks nothing
"""

from __future__ import annotations

from story_store.config import EMBEDDING_DIM

from .conftest import AUTH, make_embedding, near_embedding, sample_timeline


def _save_body(**over) -> dict:
    body = {
        "journal_entry": "Dear diary, I go to class.",
        "intensity": 3,
        "embedding": make_embedding(1.0, EMBEDDING_DIM),
        "embedding_model": "text-embedding-3-small",
        "timeline_json": sample_timeline(),
        "source": "live",
    }
    body.update(over)
    return body


# --- health -------------------------------------------------------------------

def test_health_ok_and_leaks_nothing(client):
    r = client.get("/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}  # exactly this; no counts/samples


def test_health_needs_no_auth(client):
    # No X-Story-Store-Key header at all.
    assert client.get("/health").status_code == 200


# --- auth ---------------------------------------------------------------------

def test_save_missing_key_401(client):
    r = client.post("/stories", json=_save_body())
    assert r.status_code == 401
    assert r.json() == {"error": "unauthorized"}


def test_save_wrong_key_401(client):
    r = client.post("/stories", json=_save_body(), headers={"X-Story-Store-Key": "nope"})
    assert r.status_code == 401
    assert r.json() == {"error": "unauthorized"}


def test_closest_missing_key_401(client):
    r = client.post(
        "/stories/closest",
        json={"embedding": make_embedding(1.0, EMBEDDING_DIM),
              "embedding_model": "text-embedding-3-small", "intensity": 3},
    )
    assert r.status_code == 401


# --- insert + read-back -------------------------------------------------------

def test_insert_then_retrieve_roundtrip(client):
    emb = make_embedding(2.0, EMBEDDING_DIM)
    r = client.post("/stories", json=_save_body(embedding=emb), headers=AUTH)
    assert r.status_code == 201
    body = r.json()
    assert body["saved"] is True and body["skipped_duplicate"] is False
    assert isinstance(body["id"], str) and body["id"]

    r2 = client.post(
        "/stories/closest",
        json={"embedding": emb, "embedding_model": "text-embedding-3-small",
              "intensity": 3},
        headers=AUTH,
    )
    assert r2.status_code == 200
    got = r2.json()
    assert got["found"] is True
    assert got["timeline_json"]["title"] == "A Day of Shadows"
    assert got["matched_intensity"] == 3
    assert got["source"] == "live"
    assert got["similarity"] > 0.999  # same vector -> ~1.0


# --- dedup --------------------------------------------------------------------

def test_duplicate_skipped_above_threshold(client):
    emb = make_embedding(3.0, EMBEDDING_DIM)
    assert client.post("/stories", json=_save_body(embedding=emb), headers=AUTH).status_code == 201

    dup = client.post("/stories", json=_save_body(embedding=near_embedding(emb)), headers=AUTH)
    assert dup.status_code == 200
    assert dup.json() == {"saved": False, "id": None, "skipped_duplicate": True}


def test_distinct_embedding_not_skipped(client):
    assert client.post("/stories", json=_save_body(embedding=make_embedding(4.0, EMBEDDING_DIM)), headers=AUTH).status_code == 201
    # A clearly different direction -> below 0.95 -> inserted.
    r = client.post("/stories", json=_save_body(embedding=make_embedding(900.0, EMBEDDING_DIM)), headers=AUTH)
    assert r.status_code == 201


def test_dedup_only_within_same_intensity_and_model(client):
    emb = make_embedding(5.0, EMBEDDING_DIM)
    assert client.post("/stories", json=_save_body(embedding=emb, intensity=2), headers=AUTH).status_code == 201
    # Same vector, different intensity -> NOT a duplicate -> inserted.
    r = client.post("/stories", json=_save_body(embedding=near_embedding(emb), intensity=4), headers=AUTH)
    assert r.status_code == 201


# --- cross-model ineligibility ------------------------------------------------

def test_closest_refuses_cross_model(client):
    emb = make_embedding(6.0, EMBEDDING_DIM)
    client.post("/stories", json=_save_body(embedding=emb, embedding_model="model-A"), headers=AUTH)
    # Query with a DIFFERENT model -> row is ineligible -> found:false (no bogus score).
    r = client.post(
        "/stories/closest",
        json={"embedding": emb, "embedding_model": "model-B", "intensity": 3},
        headers=AUTH,
    )
    assert r.status_code == 200
    assert r.json() == {"found": False}


# --- intensity filter ---------------------------------------------------------

def test_closest_filters_by_intensity(client):
    emb = make_embedding(7.0, EMBEDDING_DIM)
    client.post("/stories", json=_save_body(embedding=emb, intensity=1), headers=AUTH)
    # Query at a different intensity -> no eligible row.
    r = client.post(
        "/stories/closest",
        json={"embedding": emb, "embedding_model": "text-embedding-3-small", "intensity": 5},
        headers=AUTH,
    )
    assert r.json() == {"found": False}


def test_closest_empty_table_found_false(client):
    r = client.post(
        "/stories/closest",
        json={"embedding": make_embedding(8.0, EMBEDDING_DIM),
              "embedding_model": "text-embedding-3-small", "intensity": 3},
        headers=AUTH,
    )
    assert r.status_code == 200
    assert r.json() == {"found": False}


# --- SQL injection safety -----------------------------------------------------

def test_sql_injection_entry_stored_and_read_back_intact(client):
    """Store an entry containing a classic injection payload; prove it is treated
    as data (parameterised), the table survives, and the text round-trips intact."""
    payload = "'; DROP TABLE stories;--"
    emb = make_embedding(9.0, EMBEDDING_DIM)
    r = client.post("/stories", json=_save_body(journal_entry=payload, embedding=emb), headers=AUTH)
    assert r.status_code == 201

    # The table still exists and still serves rows (DROP did not execute).
    r2 = client.post(
        "/stories/closest",
        json={"embedding": emb, "embedding_model": "text-embedding-3-small", "intensity": 3},
        headers=AUTH,
    )
    assert r2.json()["found"] is True

    # And the stored journal text is byte-for-byte what we sent.
    from story_store import db
    conn = db.connect(client.app.state.db_path)
    try:
        cur = conn.execute("SELECT journal_entry FROM stories")
        entries = [row["journal_entry"] for row in cur]
    finally:
        conn.close()
    assert payload in entries


# --- body / embedding validation ----------------------------------------------

def test_wrong_embedding_length_400(client):
    r = client.post("/stories", json=_save_body(embedding=[0.1, 0.2, 0.3]), headers=AUTH)
    assert r.status_code == 400
    assert r.json()["error"] == "invalid_body"


def test_oversize_body_400(client):
    # Embedding far larger than MAX_BODY_BYTES allows.
    huge = [0.123456789] * 500_000
    r = client.post("/stories", json=_save_body(embedding=huge), headers=AUTH)
    assert r.status_code == 400
    assert r.json()["error"] == "invalid_body"


def test_journal_too_long_400(client):
    r = client.post("/stories", json=_save_body(journal_entry="x" * 4001), headers=AUTH)
    assert r.status_code == 400
    assert r.json()["error"] == "invalid_body"


def test_bad_intensity_400(client):
    r = client.post("/stories", json=_save_body(intensity=6), headers=AUTH)
    assert r.status_code == 400


def test_unknown_field_rejected_400(client):
    body = _save_body()
    body["surprise_extra"] = "nope"
    r = client.post("/stories", json=body, headers=AUTH)
    assert r.status_code == 400


# --- no key configured -> fail closed -----------------------------------------

def test_fail_closed_when_no_key_configured(client, monkeypatch):
    monkeypatch.delenv("STORY_STORE_KEY", raising=False)
    r = client.post("/stories", json=_save_body(), headers=AUTH)
    assert r.status_code == 401
