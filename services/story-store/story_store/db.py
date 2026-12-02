"""SQLite data access. PARAMETERISED QUERIES ONLY — journal entries are free
user text and are never string-built into SQL (plan-review finding 4).

Embeddings are stored as a BLOB of little-endian float64 values (struct-packed),
not as text, so there is no float-formatting drift and nothing user-controlled
ever reaches the SQL text.
"""

from __future__ import annotations

import json
import sqlite3
import struct
import uuid
from collections.abc import Iterator
from dataclasses import dataclass

_SCHEMA = """
CREATE TABLE IF NOT EXISTS stories (
    id              TEXT PRIMARY KEY,
    journal_entry   TEXT NOT NULL,
    intensity       INTEGER NOT NULL,
    embedding       BLOB NOT NULL,
    embedding_model TEXT NOT NULL,
    timeline_json   TEXT NOT NULL,
    source          TEXT NOT NULL,
    created_at      TEXT NOT NULL,
    times_used      INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_stories_match
    ON stories (intensity, embedding_model);
"""


@dataclass(frozen=True)
class StoryRow:
    """One stored story, with its embedding already unpacked to floats."""

    id: str
    journal_entry: str
    intensity: int
    embedding: list[float]
    embedding_model: str
    timeline_json: dict
    source: str


def _pack_embedding(embedding: list[float]) -> bytes:
    return struct.pack(f"<{len(embedding)}d", *embedding)


def _unpack_embedding(blob: bytes) -> list[float]:
    count = len(blob) // struct.calcsize("d")
    return list(struct.unpack(f"<{count}d", blob))


def connect(db_path: str) -> sqlite3.Connection:
    """Open a connection and ensure the schema exists."""
    conn = sqlite3.connect(db_path)
    conn.row_factory = sqlite3.Row
    conn.executescript(_SCHEMA)
    conn.commit()
    return conn


def iter_candidates(
    conn: sqlite3.Connection, *, intensity: int, embedding_model: str
) -> Iterator[StoryRow]:
    """Yield rows matching intensity AND embedding_model only.

    Filtering by embedding_model in SQL enforces the "refuse to compare across
    models" rule: an ineligible row never reaches the cosine step.
    """
    cur = conn.execute(
        "SELECT id, journal_entry, intensity, embedding, embedding_model, "
        "timeline_json, source FROM stories "
        "WHERE intensity = ? AND embedding_model = ?",
        (intensity, embedding_model),
    )
    for row in cur:
        yield StoryRow(
            id=row["id"],
            journal_entry=row["journal_entry"],
            intensity=row["intensity"],
            embedding=_unpack_embedding(row["embedding"]),
            embedding_model=row["embedding_model"],
            timeline_json=json.loads(row["timeline_json"]),
            source=row["source"],
        )


def insert_story(
    conn: sqlite3.Connection,
    *,
    journal_entry: str,
    intensity: int,
    embedding: list[float],
    embedding_model: str,
    timeline_json: dict,
    source: str,
    created_at: str,
) -> str:
    """Insert one story and return its generated id. Fully parameterised."""
    story_id = str(uuid.uuid4())
    conn.execute(
        "INSERT INTO stories "
        "(id, journal_entry, intensity, embedding, embedding_model, "
        "timeline_json, source, created_at, times_used) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)",
        (
            story_id,
            journal_entry,
            intensity,
            _pack_embedding(embedding),
            embedding_model,
            json.dumps(timeline_json, ensure_ascii=False),
            source,
            created_at,
        ),
    )
    conn.commit()
    return story_id


def get_journal_entry(conn: sqlite3.Connection, story_id: str) -> str | None:
    """Read one journal entry back by id (used by the injection-safety test)."""
    cur = conn.execute(
        "SELECT journal_entry FROM stories WHERE id = ?", (story_id,)
    )
    row = cur.fetchone()
    return row["journal_entry"] if row else None


def increment_times_used(conn: sqlite3.Connection, story_id: str) -> None:
    conn.execute(
        "UPDATE stories SET times_used = times_used + 1 WHERE id = ?",
        (story_id,),
    )
    conn.commit()
