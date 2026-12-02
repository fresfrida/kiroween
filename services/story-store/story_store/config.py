"""Configuration read from the environment, plus pinned limits.

All secrets and paths come from env (server-side only). Nothing here is logged.
The embedding dimension is PINNED (not a free env var): cosine similarity is only
meaningful across vectors of the same model AND dimension, and a silent change
would corrupt every stored comparison. A model switch is a rebuild, not a tweak.
"""

from __future__ import annotations

import os

# --- Pinned embedding geometry -------------------------------------------------
# Must match the app's EMBEDDING_DIM (plan-review finding 2). text-embedding-3-small
# is 1536 dims; pinned here so an embedding of the wrong length is rejected, not
# silently compared. Changing the model/dim means rebuilding the bank, not editing
# this at runtime.
EMBEDDING_DIM = 1536

# --- Size / abuse limits (plan-review finding 4) -------------------------------
# Journal entry length cap mirrors the app's 4000-char server-side cap.
MAX_JOURNAL_CHARS = 4000
# Hard ceiling on the raw request body, bytes. An embedding of 1536 float64s plus
# a Timeline is well under this; a giant body is refused before it can OOM the box.
MAX_BODY_BYTES = 256 * 1024  # 256 KiB
# Dedup threshold: cosine similarity strictly greater than this, at the same
# intensity AND embedding_model, skips the insert.
DEDUP_SIMILARITY = 0.95
# Rate limit for the authenticated save/retrieve routes.
RATE_LIMIT = "60/minute"


def get_store_key() -> str | None:
    """The shared secret every non-/health request must present.

    Returns None when unset so the app can fail closed (every authed request 401s)
    rather than accidentally running open. Never logged, never returned to a client.
    """
    key = os.environ.get("STORY_STORE_KEY")
    return key or None


def get_db_path() -> str:
    """Filesystem path to the SQLite DB file (env DB_PATH, gitignored).

    Defaults to a file beside the service for local/dev and CI; production sets
    DB_PATH to a persistent-disk path (see DEPLOY.md).
    """
    return os.environ.get("DB_PATH", "story_store.db")
