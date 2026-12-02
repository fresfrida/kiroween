"""Shared test fixtures: a temp-DB TestClient and embedding/timeline helpers.

No network, no real Lightsail box. Each test gets its own temp DB file and a
known STORY_STORE_KEY set in the environment.
"""

from __future__ import annotations

import importlib
import math

import pytest
from fastapi.testclient import TestClient

TEST_KEY = "test-secret-key"
AUTH = {"X-Story-Store-Key": TEST_KEY}


@pytest.fixture()
def client(tmp_path, monkeypatch):
    db_file = tmp_path / "test_store.db"
    monkeypatch.setenv("STORY_STORE_KEY", TEST_KEY)
    monkeypatch.setenv("DB_PATH", str(db_file))

    # Re-import the app fresh and point it at this test's DB file.
    from story_store import app as app_module

    importlib.reload(app_module)
    app_module.app.state.db_path = str(db_file)
    with TestClient(app_module.app, raise_server_exceptions=False) as c:
        yield c


def make_embedding(seed: float, dim: int) -> list[float]:
    """A deterministic unit-ish vector; distinct seeds give distinct directions."""
    vec = [math.sin(seed + i * 0.001) for i in range(dim)]
    return vec


def near_embedding(base: list[float], delta: float = 1e-6) -> list[float]:
    """A vector almost identical to base (cosine ~1.0) for the dedup test."""
    return [v + delta for v in base]


def sample_timeline() -> dict:
    return {
        "title": "A Day of Shadows",
        "beats": [
            {
                "id": "b1",
                "diaryLines": ["Dear diary, I went to class."],
                "surpriseLine": "The teacher smiled a beat too long.",
                "thoughts": [{"characterId": "teacher", "thought": "Hungry."}],
                "mapEffects": [{"characterId": "teacher", "effect": "flicker"}],
            }
        ],
        "affectedCharacterIds": ["teacher"],
    }
