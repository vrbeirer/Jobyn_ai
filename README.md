<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/export/jobyn-mark-reversed-1024-transparent.png">
  <img src="docs/brand/export/jobyn-mark.svg" alt="jobyn.ai" width="88" />
</picture>

<h1>jobyn.ai</h1>

<p><strong>Your résumé says it. Your code proves it.</strong></p>

<p>Jobyn checks every technical claim on your résumé against your public GitHub code,<br />
then shows the exact file, line, and snippet behind each verdict.</p>

<p>
  <a href="https://jobyn-v2.vercel.app">Live product</a> &middot;
  <a href="https://jobyn-v2.vercel.app/app?sample=1">Sample report</a> &middot;
  <a href="docs/ARCHITECTURE.md">Architecture</a>
</p>

<p>
  <a href="https://react.dev"><img alt="React 19" src="https://img.shields.io/badge/React-19-12211C?style=flat-square&amp;logo=react&amp;logoColor=D8F35B" /></a>
  <a href="https://fastapi.tiangolo.com"><img alt="FastAPI 0.121" src="https://img.shields.io/badge/FastAPI-0.121-12211C?style=flat-square&amp;logo=fastapi&amp;logoColor=D8F35B" /></a>
  <a href="https://onnxruntime.ai"><img alt="ONNX INT8" src="https://img.shields.io/badge/ONNX-INT8-12211C?style=flat-square&amp;logo=onnx&amp;logoColor=D8F35B" /></a>
  <a href="LICENSE"><img alt="MIT license" src="https://img.shields.io/badge/license-MIT-12211C?style=flat-square" /></a>
</p>

</div>

![jobyn.ai home screen](docs/assets/home.png)

## Why Jobyn

Résumés describe intent. Code shows what actually shipped. Jobyn connects the two without turning the result into a score, a ranking, or a hiring decision.

| You write | Jobyn reads | You get |
| --- | --- | --- |
| "Built a multi-provider LLM router with automatic failover." | Your public repositories, bounded to source, dependency, config, and README files | `Supported` with the router file, line, and excerpt |
| "Implemented a RAG pipeline." | The same evidence set, searched with TF-IDF and inspected for implementation patterns | `Partial`, `Insufficient`, or `Contradicted` — with the reason |

Every claim gets one of four fixed labels:

```text
supported · partial · insufficient · contradicted
```

No proficiency score. No "hire / reject" recommendation. No invented evidence.

### What the report shows

![jobyn.ai evidence report](docs/assets/report.png)

- The exact repository, file path, line number, and excerpt behind a verdict.
- A skill map with evidence levels: `implemented > used > documented > declared > inferred`.
- Advanced capabilities such as RAG, Kubernetes, and vector search require implementation-level evidence — a dependency declaration is not enough.
- Transferable-skill hints are explicitly labelled as inference, never as proof.

## How it works

```mermaid
flowchart TB
    R["Résumé<br/>PDF / TXT"] --> P["Extract claims<br/>deterministic rules"]
    G["Public GitHub repos"] --> F["Fetch + filter<br/>≤ 90 files / repo"]
    P --> M["Claim + evidence pair"]
    F --> C["Chunk + TF-IDF index"]
    C --> M
    M --> K["INT8 MiniLM cross-encoder<br/>4 labels"]
    K --> S["Skill DNA<br/>implemented → inferred"]
    C -. "top excerpts" .-> L["Optional LLM explanation<br/>never sets labels"]
    K --> O["Evidence report<br/>file · line · snippet"]
    S --> O
    L --> O
```

1. **Connect GitHub.** OAuth with `read:user`; Jobyn verifies that you can push to the repositories you submit. No write access is requested.
2. **Upload a résumé and repository URLs.** PDF or plain text, up to five public repositories.
3. **Extract claims.** A deterministic parser finds up to eight technical statements that start with an action verb and mention a technology.
4. **Fetch evidence.** Public repository files are read as data, never executed. File count, file size, total bytes, and repository count are capped.
5. **Retrieve.** Files are split into ~900-character chunks and ranked against each claim with a dependency-free TF-IDF cosine index.
6. **Classify.** The claim and its top excerpts are passed as a pair to a fine-tuned MiniLM cross-encoder. The local INT8 ONNX model is the only source of labels.
7. **Build Skill DNA.** Skills are scored by evidence level, not a made-up proficiency number.
8. **Explain (optional).** An LLM can rewrite the rationale in clearer language. It never sees the label and cannot change it.
9. **Return the report.** Every verdict carries its evidence trail; the temporary workspace is removed before the response finishes.

## The model

The classifier is a small **cross-encoder**, not a generative model. It reads a claim and its retrieved evidence together and decides whether the evidence supports the claim's wording.

| | |
| --- | --- |
| Base model | [`cross-encoder/ms-marco-MiniLM-L-6-v2`](https://huggingface.co/cross-encoder/ms-marco-MiniLM-L-6-v2) — ~22M parameters |
| Task | 4-class claim ↔ evidence classification |
| Labels | `supported`, `partial`, `insufficient`, `contradicted` |
| Training | Full fine-tune, 30 epochs, learning rate `5e-5`, best validation checkpoint by macro F1 |
| LoRA / PEFT | Not used — the base model is already tiny and full fine-tuning exports to ONNX more simply |
| Calibration | Single temperature fitted on validation NLL, stored in `metadata.json`, applied before softmax |
| Export | PyTorch → fp32 ONNX → dynamic INT8 quantization |
| Artifact size | 91.8 MB fp32 → **23.0 MB** INT8 `model.onnx` (**23.7 MB** artifact directory) |
| CPU latency | **8.32 ms** mean / **13.57 ms** p95 per example |
| Test result | **0.75 accuracy**, **0.6667 macro F1** on the 16-example synthetic test split |

A compact evaluation of all four paths:

| Model | Accuracy | Macro F1 | Mean latency | Artifact size |
| --- | ---: | ---: | ---: | ---: |
| TF-IDF + logistic regression | 0.5000 | 0.3333 | 0.52 ms | 35,850 B |
| Pretrained transformer (random head) | 0.2500 | 0.1667 | 31.58 ms | 90.9 MB |
| Fine-tuned transformer | 0.7500 | 0.6667 | 27.76 ms | 91.8 MB |
| **Fine-tuned + INT8 ONNX** | **0.7500** | **0.6667** | **8.32 ms** | **23.7 MB** |

> These numbers come from `ml/evaluate.py` on a small synthetic test split. They are not benchmark results on real candidates. `insufficient` recall is `0.0`; those examples collapse into `partial`. Full report: [`ml/results/EVALUATION.md`](ml/results/EVALUATION.md).

### Training data

`ml/prepare_dataset.py` contains 24 hand-written synthetic scenarios (six per label) and generates four variants of each. Splits are grouped by scenario, so paraphrases of the same scenario cannot leak across train, validation, and test. Everything is synthetic, English-only, and Python/JavaScript-centric; no scraped personal data is used.

### Retrieval

Production retrieval is deliberately dependency-free and small enough for a small CPU instance:

- ~900-character chunks with two lines of overlap.
- A curated stopword list and a tokeniser that normalises `_`, `-`, `/`, and `.`.
- IDF computed over the current analysis corpus; cosine similarity ranks the top excerpts.
- `top_k=4`, `min_score=0.02`; source evidence is ordered ahead of docs and dependency files.
- Contradiction checks look for negation/stub markers near the claim's best-matching line, not across the whole file.

### Optional LLM

The explanation layer is narrow by design:

- OpenRouter model: `google/gemma-4-31b-it:free` (configurable).
- It receives only the claim text and up to two retrieved excerpts — never the full résumé, the classifier label, or the confidence.
- The response must validate against a Pydantic schema; malformed JSON is discarded.
- If the call fails, times out, or is rate-limited, the deterministic rationale remains.
- Labels always come from the local classifier.

### Graceful fallback

If the INT8 artifacts are missing, Jobyn runs a transparent TF-IDF + rule baseline and reports `classifier_training: "pending"`. The fallback is explicitly labelled `heuristic-tfidf-v1` and never presented as the fine-tuned model.

## Tech stack

| Layer | Stack |
| --- | --- |
| Frontend | React 19, TypeScript 5.6, Vite 6, Tailwind CSS 3.4, Framer Motion 12, Lenis, Radix Slot |
| Typography | Space Grotesk (display), Manrope (UI/body), JetBrains Mono (evidence), self-hosted via `@fontsource-variable/*` |
| Backend | FastAPI 0.121, Pydantic 2.11, Uvicorn, HTTPX, PyMuPDF, python-multipart |
| ML runtime | ONNX Runtime (CPU), Hugging Face `tokenizers`, NumPy |
| ML training | PyTorch, Hugging Face Transformers, scikit-learn baselines, MLflow (local tracking) |
| Auth | GitHub OAuth, Fernet-encrypted stateless sessions, push-access ownership checks |
| Hosting | Vercel (static frontend), Render (FastAPI service) |

## Project layout

```text
Jobyn_ai/
├── backend/        FastAPI app, schemas, GitHub ingestion, classifier, tests
├── frontend/       React product site and evidence workspace
├── ml/             Dataset prep, fine-tuning, ONNX export, quantization, evaluation
├── notebooks/      Colab notebook for the fine-tuning run
├── docs/           Architecture notes and brand assets
├── scripts/        Model fetch, memory measurement, QA tooling
└── legacy/         V1 Flask prototype, preserved for reference only
```

## Run locally

### Backend

```bash
python -m venv .venv

# Windows
.venv\Scripts\activate
# macOS / Linux
# source .venv/bin/activate

pip install -r backend/requirements.txt
cp .env.example .env
```

For local UI work without GitHub OAuth, set:

```dotenv
REQUIRE_GITHUB_AUTH=false
```

Then start the API:

```bash
uvicorn app.main:app --reload --port 8000 --app-dir backend
```

The API is at `http://localhost:8000`; interactive docs are at `/docs` locally (disabled on Render by default).

### Frontend

```bash
cd frontend
npm install
```

Create `frontend/.env.local`:

```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

```bash
npm run dev
```

Open `http://localhost:5173`. The bundled sample report is at `/app?sample=1` and needs no upload or GitHub login.

### Tests

```bash
cd backend
pytest

cd ../frontend
npm run typecheck
npm run build
```

## Environment variables

| Variable | Purpose |
| --- | --- |
| `OPENROUTER_API_KEY` | Optional; enables LLM-written explanations. Labels do not depend on it. |
| `OPENROUTER_MODEL` | Default `google/gemma-4-31b-it:free`. |
| `GITHUB_TOKEN` | Optional fine-grained, public-repo-read-only server token that raises the public GitHub API rate limit. |
| `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` | GitHub OAuth App credentials. |
| `GITHUB_OAUTH_REDIRECT_URI` | OAuth callback URL. |
| `GITHUB_OAUTH_SCOPES` | Default `read:user`. |
| `SESSION_SECRET` | 32+ random characters used to encrypt sessions. Rotating it invalidates existing sessions. |
| `SESSION_TTL_SECONDS` | Session lifetime; default `43200` (12 hours). |
| `REQUIRE_GITHUB_AUTH` | `true` requires OAuth and verifies push access to submitted repos. |
| `ENABLE_API_DOCS` | `true` serves `/docs`; defaults to off when `RENDER` is set. |
| `FRONTEND_ORIGINS` | Required in production. Comma-separated exact origins; there is no wildcard fallback. |
| `MODEL_DIR` | Directory holding `model.onnx`, `tokenizer.json`, `labels.json`, `metadata.json`. |
| `MODEL_ARTIFACT_URL` | Optional HTTPS zip downloaded during the Render build. |
| `MODEL_ARTIFACT_SHA256` | Optional SHA-256 of the artifact zip; the build fails on a mismatch. |
| `MAX_REPOS`, `MAX_REPO_FILES`, `MAX_FILE_BYTES`, `MAX_REPO_TOTAL_BYTES` | Ingestion limits. |
| `MAX_RESUME_BYTES`, `MAX_REQUEST_BYTES` | Upload limits. |
| `MAX_CLAIMS`, `MAX_SKILLS`, `MAX_EVIDENCE_CHUNKS` | Analysis caps. |
| `MAX_CONCURRENT_ANALYSES` | In-process concurrency cap. |
| `ANALYSIS_QUEUE_TIMEOUT` | Seconds a request may wait for a slot before a friendly `503`. |
| `RATE_LIMIT_ENABLED`, `RATE_LIMIT_WINDOW_SECONDS` | In-process abuse limits; enabled by default. |
| `RATE_LIMIT_ANALYSES`, `RATE_LIMIT_AUTH` | Requests per window for analysis and auth routes. |
| `VITE_API_BASE_URL` | Frontend-only API base URL. |

## API

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/health` | Service, classifier, and model status. |
| `GET` | `/api/meta` | Public engine limits and capabilities. |
| `GET` | `/api/sample` | Bundled sample analysis; no upload required. |
| `POST` | `/api/analyze` | Multipart `resume` + newline/comma-separated `repos`. |
| `GET` | `/auth/github/start` | Start GitHub OAuth. |
| `GET` | `/auth/github/callback` | OAuth callback; returns the encrypted session in a URL fragment. |
| `GET` | `/api/auth/me` | Signed-in GitHub profile. |
| `GET` | `/api/auth/repos` | Repositories the signed-in user can push to. |
| `POST` | `/api/auth/logout` | Client-side session removal. |

## Deploy

### Frontend on Vercel

- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Environment: `VITE_API_BASE_URL` pointing at the FastAPI service

`frontend/vercel.json` rewrites SPA routes to `index.html` and sets a strict Content-Security-Policy, HSTS, frame protection, permissions policy, `nosniff`, and a referrer policy.

### Backend on Render

- `render.yaml` pins Python 3.11.9, one Uvicorn worker, and `/health` as the health check.
- Add `OPENROUTER_API_KEY`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `SESSION_SECRET`, and the exact `FRONTEND_ORIGINS` as secret environment variables.
- API docs are disabled automatically on Render; set `ENABLE_API_DOCS=false` explicitly if you prefer.
- Set `MODEL_ARTIFACT_URL` to an HTTPS zip containing the classifier artifacts, or leave it empty to run the heuristic fallback. Set `MODEL_ARTIFACT_SHA256` to pin the exact archive.
- GitHub OAuth callback URL: `https://<your-api-host>/auth/github/callback`.

## Privacy and security

- **Read-only GitHub.** OAuth requests `read:user`; Jobyn never writes to a repository.
- **Public code only.** Repository content is fetched from public URLs; private code is not part of the product.
- **Nothing stored.** Résumé files and repository text are processed for the request and the temporary workspace is deleted afterwards. There is no database and no analytics.
- **Data, not instructions.** Repository content is never executed. Every claim and excerpt sent to the optional LLM is sanitised and passed as delimited data, and the LLM cannot set a label.
- **Secrets stay server-side.** OpenRouter and GitHub tokens never reach the browser; only `VITE_API_BASE_URL` is public.
- **Encrypted sessions.** The GitHub access token lives inside a Fernet-encrypted, stateless session with a 12-hour TTL. The browser also stores the expiry and drops expired tokens; logout clears the local copy.
- **Abuse limits.** `/api/analyze` is rate-limited per token (or IP when signed out), and requests wait at most `ANALYSIS_QUEUE_TIMEOUT` for a slot. Excess load returns a friendly `503` instead of queueing forever.
- **Exact CORS and browser hardening.** There is no wildcard origin. The API sets `nosniff`, frame denial, a strict CSP on JSON responses, and HSTS behind HTTPS; Vercel sets a CSP, HSTS, frame protection, and permissions policy for the frontend.
- **Bounded work.** Upload size, PDF page count, repository count, file count, total bytes, claim count, and concurrency are capped.
- **Evidence over inference.** An LLM never decides whether a claim is supported; that decision is local, deterministic, and reproducible.

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full request lifecycle, module responsibilities, and failure modes.

## Current limitations

- The classifier is trained and evaluated on a small synthetic dataset; the 16-example test split cannot establish real-world hiring or proficiency validity.
- `insufficient` recall is `0.0`; the model often collapses that class into `partial`.
- Scanned/image-only PDFs are unsupported. Export a text-based PDF first.
- GitHub API rate limits apply; `GITHUB_TOKEN` raises the ceiling.
- The trained ONNX artifacts are intentionally not committed to git.
- Jobyn is an evidence reader, not a ranking engine, a rejection tool, or a hiring decision.

## License

[MIT](LICENSE)

---

Built by [Pranav](https://pranavp-portfolio.vercel.app/) · [LinkedIn](https://www.linkedin.com/in/patil04) · [pranavp4.work@gmail.com](mailto:pranavp4.work@gmail.com)
