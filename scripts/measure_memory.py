"""Measure the actual resident memory of the production backend path.

Run from the repository root:

    venv\\Scripts\\python.exe scripts\\measure_memory.py

The script imports the app, runs the sample analysis through the same code path
as a request, and prints RSS before/after. It does not claim Render compatibility
on its own; the Render Linux footprint differs from local Windows.
"""

from __future__ import annotations

import asyncio
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "backend"))
os.environ.setdefault("MODEL_DIR", str(ROOT / "backend" / "models" / "claim_classifier"))


def rss_mb() -> float | None:
    try:
        import psutil

        return round(psutil.Process().memory_info().rss / 1_048_576, 1)
    except Exception:
        return None


async def main() -> None:
    from app.services.classifier import classifier
    from app.services.pipeline import sample_analysis

    before = rss_mb()
    classifier.load()
    result = await sample_analysis()
    after = rss_mb()
    print(f"classifier_available={classifier.available}")
    print(f"rss_before_mb={before}")
    print(f"rss_after_mb={after}")
    print(f"skills={len(result.skills)} claims={len(result.claims)}")
    if before is not None and after is not None:
        print(f"delta_mb={round(after - before, 1)}")
        print("budget_400mb_ok=", after < 400)


if __name__ == "__main__":
    asyncio.run(main())
