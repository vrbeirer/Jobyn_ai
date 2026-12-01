import tempfile
from pathlib import Path

from app.services.pipeline import analysis_workspace


def test_workspace_is_removed_after_use():
    with analysis_workspace() as workspace:
        (workspace / "resume.txt").write_text("temporary", encoding="utf-8")
        saved = workspace
        assert saved.exists()
    assert not saved.exists()


def test_no_jobyn_temp_dirs_leak():
    before = set(Path(tempfile.gettempdir()).glob("jobyn-*"))
    with analysis_workspace() as workspace:
        (workspace / "x.txt").write_text("x", encoding="utf-8")
    after = set(Path(tempfile.gettempdir()).glob("jobyn-*"))
    assert after <= before
