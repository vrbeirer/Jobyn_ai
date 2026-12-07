import os
import sys
from pathlib import Path

BACKEND = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND))

os.environ["MODEL_DIR"] = str(BACKEND / "models" / "__missing_for_tests__")
os.environ["OPENROUTER_API_KEY"] = ""
os.environ["GITHUB_TOKEN"] = ""
os.environ["GITHUB_CLIENT_ID"] = "test-client"
os.environ["GITHUB_CLIENT_SECRET"] = "test-secret"
os.environ["GITHUB_OAUTH_REDIRECT_URI"] = "http://localhost:8000/auth/github/callback"
os.environ["SESSION_SECRET"] = "test-session-secret"
os.environ["REQUIRE_GITHUB_AUTH"] = "false"
os.environ["RATE_LIMIT_ENABLED"] = "false"
os.environ.setdefault("FRONTEND_ORIGINS", "http://localhost:5173")
