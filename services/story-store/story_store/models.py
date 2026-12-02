"""Request/response models. Mirrors the shared HTTP contract + the Timeline shape.

The Timeline model mirrors src/shared/timelineSchema.ts (title, beats[],
affectedCharacterIds[]). It is validated structurally and forbids unknown top-level
keys, matching the app's Zod `.strict()`. The app remains the source of truth for
cast-id correctness; this service stores and returns well-shaped timelines.
"""

from __future__ import annotations

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from .config import EMBEDDING_DIM, MAX_JOURNAL_CHARS

Intensity = Literal[1, 2, 3, 4, 5]
Source = Literal["seed", "live"]

MAP_EFFECT_KINDS = ("bloodstain", "kaputEyes", "flicker", "lockedDoorCracks", "storm")


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class Thought(_Strict):
    characterId: str = Field(min_length=1)
    thought: str = Field(min_length=1)


class MapEffect(_Strict):
    characterId: str = Field(min_length=1)
    effect: Literal["bloodstain", "kaputEyes", "flicker", "lockedDoorCracks", "storm"]


class Beat(_Strict):
    id: str = Field(min_length=1)
    diaryLines: list[str] = Field(min_length=1)
    surpriseLine: str | None = Field(default=None, min_length=1)
    thoughts: list[Thought]
    mapEffects: list[MapEffect]


class Timeline(_Strict):
    title: str = Field(min_length=1)
    beats: list[Beat] = Field(min_length=1)
    affectedCharacterIds: list[str]


class _HasEmbedding(_Strict):
    embedding: list[float]

    @field_validator("embedding")
    @classmethod
    def _embedding_has_pinned_dim(cls, values: list[float]) -> list[float]:
        # Length must equal the pinned EMBEDDING_DIM. A wrong length is a schema
        # violation (-> 400 invalid_body), never a silently-compared vector.
        if len(values) != EMBEDDING_DIM:
            raise ValueError(
                f"embedding must have exactly {EMBEDDING_DIM} values, got {len(values)}"
            )
        return values


class SaveRequest(_HasEmbedding):
    journal_entry: str = Field(min_length=1, max_length=MAX_JOURNAL_CHARS)
    intensity: Intensity
    embedding_model: str = Field(min_length=1)
    timeline_json: Timeline
    source: Source


class ClosestRequest(_HasEmbedding):
    embedding_model: str = Field(min_length=1)
    intensity: Intensity
