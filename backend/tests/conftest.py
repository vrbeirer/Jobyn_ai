import os
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))

os.environ["MODEL_DIR"] = str(BACKEND / "models" / "__missing_for_tests__")
os.environ["OPENROUTER_API_KEY"] = ""
os.environ["GITHUB_TOKEN"] = ""
