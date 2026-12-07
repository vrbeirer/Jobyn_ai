"""Optionally fetch prebuilt classifier artifacts during a Render build.

Set MODEL_ARTIFACT_URL to an HTTPS URL for a zip containing model.onnx,
tokenizer.json, labels.json and metadata.json. If unset, the backend simply runs
with the heuristic baseline, so builds never fail because of this step.
"""

from __future__ import annotations

import hashlib
import hmac
import io
import os
import sys
import urllib.request
import zipfile
from pathlib import Path

MAX_BYTES = 80_000_000
MAX_UNCOMPRESSED_BYTES = 200_000_000
MAX_MEMBERS = 40


def main() -> None:
    url = os.getenv("MODEL_ARTIFACT_URL", "").strip()
    dest = Path(os.getenv("MODEL_DIR", "backend/models/claim_classifier"))
    if not url:
        print("MODEL_ARTIFACT_URL not set; skipping classifier download.")
        return
    if not url.startswith("https://"):
        sys.exit("MODEL_ARTIFACT_URL must use HTTPS.")

    dest.mkdir(parents=True, exist_ok=True)
    request = urllib.request.Request(url, headers={"User-Agent": "jobyn-build/2.0"})
    with urllib.request.urlopen(request, timeout=120) as response:
        data = response.read(MAX_BYTES + 1)
    if len(data) > MAX_BYTES:
        sys.exit("Model artifact exceeds the 80 MB build limit.")

    expected = os.getenv("MODEL_ARTIFACT_SHA256", "").strip().lower()
    if expected:
        actual = hashlib.sha256(data).hexdigest()
        if not hmac.compare_digest(actual, expected):
            sys.exit(
                "Model artifact checksum mismatch. "
                "Set MODEL_ARTIFACT_SHA256 to the SHA-256 of the exact zip."
            )

    root = dest.resolve()
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        members = archive.infolist()
        if len(members) > MAX_MEMBERS:
            sys.exit(f"Model archive contains too many files ({MAX_MEMBERS} maximum).")
        total = sum(info.file_size for info in members if not info.is_dir())
        if total > MAX_UNCOMPRESSED_BYTES:
            sys.exit("Model archive expands beyond the 200 MB build limit.")
        for info in members:
            member = info.filename
            target = (root / member).resolve()
            if root not in target.parents and target != root:
                continue
            if member.endswith("/"):
                target.mkdir(parents=True, exist_ok=True)
            else:
                target.parent.mkdir(parents=True, exist_ok=True)
                target.write_bytes(archive.read(member))

    required = ["model.onnx", "tokenizer.json", "labels.json", "metadata.json"]
    missing = [name for name in required if not (dest / name).exists()]
    if missing:
        sys.exit(f"Model archive is missing: {', '.join(missing)}")
    print(f"Installed classifier artifacts into {dest}")


if __name__ == "__main__":
    main()
