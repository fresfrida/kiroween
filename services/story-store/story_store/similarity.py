"""Cosine similarity in pure Python (stdlib only, no numpy/vector extension)."""

from __future__ import annotations

import math
from collections.abc import Sequence


def cosine_similarity(a: Sequence[float], b: Sequence[float]) -> float:
    """Cosine similarity of two equal-length vectors, in range [-1, 1].

    Callers guarantee equal length (both validated against EMBEDDING_DIM) and the
    same embedding_model (the service refuses to compare across models upstream).
    Returns 0.0 if either vector is all-zero, since similarity is undefined there.
    """
    if len(a) != len(b):
        raise ValueError("cosine_similarity: vectors must be the same length")
    dot = 0.0
    norm_a = 0.0
    norm_b = 0.0
    for x, y in zip(a, b):
        dot += x * y
        norm_a += x * x
        norm_b += y * y
    if norm_a == 0.0 or norm_b == 0.0:
        return 0.0
    return dot / (math.sqrt(norm_a) * math.sqrt(norm_b))
