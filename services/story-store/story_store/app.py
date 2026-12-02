"""FastAPI application: /health, POST /stories, POST /stories/closest.

Security posture (plan-review finding 4):
- Every request except /health carries X-Story-Store-Key == env STORY_STORE_KEY.
  The key is read from env only, compared constant-time, NEVER logged or echoed.
- Parameterised SQLite queries only (see db.py).
- Hard max body size + journal/embedding length caps (see config.py / models.py).
- In-process rate limiting (slowapi token bucket) on the authed routes.
- No list/dump endpoint; /stories/closest returns exactly one story. Error bodies
  carry a short machine code + static detail, never stored rows or stack traces.
- Intended to bind to localhost behind a reverse proxy, not the open internet
  (see DEPLOY.md); the header is defence-in-depth, not the only control.
"""

from __future__ import annotations

import hmac
from datetime import datetime, timezone

from fastapi import Depends, FastAPI, Header, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from slowapi import Limiter
from slowapi.util import get_remote_address

from . import config, db
from .models import ClosestRequest, SaveRequest
from .similarity import cosine_similarity

HEADER_NAME = "X-Story-Store-Key"

limiter = Limiter(key_func=get_remote_address)
app = FastAPI(title="story-store", docs_url=None, redoc_url=None, openapi_url=None)
app.state.limiter = limiter


def _db_path() -> str:
    # Read at request time so tests can set DB_PATH per test via env/monkeypatch.
    return app.state.db_path if hasattr(app.state, "db_path") else config.get_db_path()


def _error(status: int, code: str, detail: str | None = None) -> JSONResponse:
    body: dict[str, object] = {"error": code}
    if detail is not None:
        body["detail"] = detail
    return JSONResponse(status_code=status, content=body)


@app.exception_handler(ValidationError)
async def _on_validation_error(_: Request, exc: ValidationError) -> JSONResponse:
    # Pydantic messages describe the schema violation, not stored data. Keep the
    # detail generic-but-useful; never include the offending body back verbatim.
    first = exc.errors()[0] if exc.errors() else {}
    loc = ".".join(str(p) for p in first.get("loc", ())) or "body"
    return _error(400, "invalid_body", f"invalid field: {loc}")


@app.exception_handler(429)
async def _on_rate_limit(_: Request, __: object) -> JSONResponse:
    return _error(429, "rate_limited")


@app.exception_handler(Exception)
async def _on_unexpected(_: Request, __: Exception) -> JSONResponse:
    # Never leak a stack trace or internal state to the caller.
    return _error(500, "internal_error")


async def require_key(x_story_store_key: str | None = Header(default=None)) -> None:
    """Fail closed: 401 on missing/wrong key, and also when no key is configured."""
    configured = config.get_store_key()
    presented = x_story_store_key or ""
    if configured is None or not hmac.compare_digest(presented, configured):
        # Raise a sentinel the handler turns into 401 without echoing the key.
        raise _Unauthorized()


class _Unauthorized(Exception):
    pass


@app.exception_handler(_Unauthorized)
async def _on_unauthorized(_: Request, __: _Unauthorized) -> JSONResponse:
    return _error(401, "unauthorized")


def _check_body_size(request: Request) -> JSONResponse | None:
    cl = request.headers.get("content-length")
    if cl is not None:
        try:
            if int(cl) > config.MAX_BODY_BYTES:
                return _error(400, "invalid_body", "body too large")
        except ValueError:
            return _error(400, "invalid_body", "bad content-length")
    return None


@app.get("/health")
async def health() -> dict[str, str]:
    # No auth. Liveness only — leaks nothing (no row counts, no samples).
    return {"status": "ok"}


@app.post("/stories")
@limiter.limit(config.RATE_LIMIT)
async def save_story(request: Request, _: None = Depends(require_key)) -> JSONResponse:
    too_big = _check_body_size(request)
    if too_big is not None:
        return too_big
    raw = await request.body()
    if len(raw) > config.MAX_BODY_BYTES:
        return _error(400, "invalid_body", "body too large")

    payload = SaveRequest.model_validate_json(raw)
    embedding = payload.embedding

    conn = db.connect(_db_path())
    try:
        for row in db.iter_candidates(
            conn,
            intensity=payload.intensity,
            embedding_model=payload.embedding_model,
        ):
            if cosine_similarity(embedding, row.embedding) > config.DEDUP_SIMILARITY:
                return JSONResponse(
                    status_code=200,
                    content={"saved": False, "id": None, "skipped_duplicate": True},
                )

        story_id = db.insert_story(
            conn,
            journal_entry=payload.journal_entry,
            intensity=payload.intensity,
            embedding=embedding,
            embedding_model=payload.embedding_model,
            timeline_json=payload.timeline_json.model_dump(exclude_none=True),
            source=payload.source,
            created_at=datetime.now(timezone.utc).isoformat(),
        )
    finally:
        conn.close()

    return JSONResponse(
        status_code=201,
        content={"saved": True, "id": story_id, "skipped_duplicate": False},
    )


@app.post("/stories/closest")
@limiter.limit(config.RATE_LIMIT)
async def closest_story(
    request: Request, _: None = Depends(require_key)
) -> JSONResponse:
    too_big = _check_body_size(request)
    if too_big is not None:
        return too_big
    raw = await request.body()
    if len(raw) > config.MAX_BODY_BYTES:
        return _error(400, "invalid_body", "body too large")

    payload = ClosestRequest.model_validate_json(raw)
    embedding = payload.embedding

    conn = db.connect(_db_path())
    try:
        best = None
        best_sim = -2.0
        for row in db.iter_candidates(
            conn,
            intensity=payload.intensity,
            embedding_model=payload.embedding_model,
        ):
            sim = cosine_similarity(embedding, row.embedding)
            if sim > best_sim:
                best_sim = sim
                best = row
        if best is None:
            return JSONResponse(status_code=200, content={"found": False})
        db.increment_times_used(conn, best.id)
    finally:
        conn.close()

    return JSONResponse(
        status_code=200,
        content={
            "found": True,
            "timeline_json": best.timeline_json,
            "similarity": best_sim,
            "matched_intensity": best.intensity,
            "source": best.source,
        },
    )
