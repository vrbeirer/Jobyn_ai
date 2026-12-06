# Jobyn.ai

Jobyn checks the technical claims on your résumé against your public GitHub code.
It gives you an evidence report with the exact file behind every verdict.

Jobyn reads a resume, inspects public GitHub repositories, and traces each technical claim to the code that supports it — or says plainly that the evidence is missing. It is a portfolio evidence reader, not a hiring decision, a proficiency score, or a ranking engine.

V1 lived in `legacy/`. V2 is a FastAPI backend plus a React frontend, designed to run inside a Render free-tier instance and a static Vercel deployment.

Live deployment:

- Frontend: `https://jobyn-v2.vercel.app`
- Backend: `https://jobyn-ai.onrender.com` (`/health`)

---

## What V2 changes

| V1 | V2 |
| --- | --- |
| Flask app | FastAPI + Pydantic contracts |
| OpenAI decided labels | A compact local classifier decides labels |
| LLM-centric analysis | Retrieval + evidence rules + optional explanation layer |
| Auth and persistence | No accounts, no database, no stored resumes |
| Heavy ML dependencies | ONNX Runtime + INT8, no PyTorch in production |
| Generic dashboard UI | Purpose-built evidence ledger UI |

The two flagship surfaces are **Skill DNA** and **Claim-to-Evidence**.

### Skill DNA

Skill DNA merges what the resume claims with what the repositories demonstrate. Every skill is placed on an evidence ladder instead of an invented proficiency percentage:

```
implemented > used > documented > declared > inferred
```

A dependency in `requirements.txt` is a declaration. A retrieval + generation pipeline in source is an implementation. Advanced capabilities such as RAG, Kubernetes, or microservices cannot be marked demonstrated from a dependency or README mention alone.

Adjacent skills (for example, PyTorch demonstrated, TensorFlow claimed) can be shown as **inferred** — always labelled as inference, never as evidence.

### Claim-to-Evidence

Each resume claim is assessed against retrieved repository excerpts and receives one of four labels:

| Label | Meaning |
| --- | --- |
| `supported` | Source evidence directly matches the claim's technology and behaviour. |
| `partial` | Some evidence matches, but the claim's scope is broader than what was found. |
| `insufficient` | The supplied repositories do not establish the claim either way. |
| `contradicted` | Evidence conflicts with the claim: a stub, explicit negation, or removed behaviour. |

Every claim keeps its receipt: the assessment shows the file, line, excerpt, evidence basis, confidence, and the method that produced the label.

### Honest vocabulary

**Evidence basis**

| Basis | Meaning |
| --- | --- |
| `verified_evidence` | At least one source-code excerpt was retrieved. |
| `model_inference` | Only non-source evidence (docs/config) was available. |
| `not_established` | No relevant excerpt was retrieved. |

**What it is not**

- Not a lie detector. Missing evidence is not proof that a claim is false.
- Not a proficiency score. Confidence describes certainty about the evidence match, not professional ability.
- Not a hiring decision. It does not rank, reject, or recommend candidates.
- Not a replacement for reading the linked source.

---

## Architecture at a glance

```mermaid
flowchart LR
    A[Resume PDF/TXT/MD] --> B[Resume extraction]
    B --> C[Deterministic claim extraction]
    D[Public GitHub repos] --> E[Bounded fetch + sanitisation]
    E --> F[Evidence chunking]
    F --> G[TF-IDF retrieval]
    C --> G
    G --> H[Claim classifier]
    E --> I[Implementation pattern detection]
    C --> J[Skill DNA engine]
    I --> J
    H --> K[Claim assessments]
    J --> K
    K --> L[Optional OpenRouter explanations]
    L --> M[FastAPI response]
    K --> M
    M --> N[React evidence ledger]
```

Detailed design, failure modes, and data contracts are in [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

---

## Stack

| Layer | Choice |
| --- | --- |
| API | FastAPI, Pydantic, Uvicorn |
| Retrieval | Dependency-free TF-IDF cosine similarity |
| Classifier | INT8 ONNX cross-encoder; transparent heuristic fallback |
| Resume parsing | PyMuPDF for PDF, UTF-8 for text/Markdown |
| Explanation layer | OpenRouter, optional, explanations only |
| Frontend | Vite, React 18, TypeScript, Tailwind CSS |
| Motion/icons | framer-motion, lucide-react |
| Training | PyTorch/Transformers in Colab only, never in production |
| Deployment | Render free tier (API), Vercel (frontend) |

Production requirements intentionally exclude PyTorch, Transformers, sentence-transformers, scikit-learn, and MLflow.

---

## Repository layout

```text
backend/
  app/
    main.py                 FastAPI endpoints, CORS, limits
    config.py               Environment-driven settings
    schemas.py              Shared API contracts
    services/
      resume.py             PDF/text extraction, claim segmentation
      github.py             Public repo fetch, sanitisation, limits
      evidence.py           Chunking and implementation-pattern detection
      retrieval.py          Pure-Python TF-IDF retrieval
      classifier.py         ONNX classifier + heuristic fallback
      skills.py             Skill DNA scoring and inference
      llm.py                OpenRouter explanation client
      pipeline.py           End-to-end orchestration
    fixtures/               Sample resume and bundled demo repository
  tests/                    44 backend tests
  models/claim_classifier/  Artifact contract; ONNX files not committed
frontend/
  src/components/           Hero, IntakeForm, Results, SkillDNA, ClaimEvidence, Method
  src/lib/                  API client, types, formatting
docs/
  ARCHITECTURE.md           Runtime design, contracts, failure modes, deployment
ml/
  prepare_dataset.py        Grouped synthetic dataset + dataset card
  train.py                  Fine-tuning + temperature calibration
  evaluate.py               Baseline/model/ONNX benchmark; pending if artifacts absent
  export_onnx.py            FP32 ONNX export
  quantize.py               Dynamic INT8 quantization
  results/                  Evaluation metrics and report
notebooks/
  jobyn_finetune_colab.ipynb
scripts/
  fetch_model.py            Optional Render build-time artifact download
  measure_memory.py         Actual RSS measurement
render.yaml
legacy/                     Preserved V1 implementation
```

---

## Quickstart

### Prerequisites

- Python 3.11+
- Node.js 20+
- A public GitHub repository URL for a live analysis. Use `/tree/<branch>` or `?ref=<branch>` to inspect a non-default branch.
- Optional: an OpenRouter API key for the explanation layer

### 1. Create the environment

Windows PowerShell:

```powershell
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r backend/requirements.txt -r backend/requirements-dev.txt
```

macOS/Linux:

```bash
python3 -m venv venv
source venv/bin/activate
pip install -r backend/requirements.txt -r backend/requirements-dev.txt
```

### 2. Configure environment variables

```powershell
Copy-Item .env.example .env
```

Edit `.env`. The application runs without OpenRouter configured: labels come from the local classifier, and explanations fall back to deterministic text. To enable the explanation layer:

```dotenv
OPENROUTER_API_KEY=sk-or-...
OPENROUTER_MODEL=google/gemma-4-31b-it:free
```

Never expose `OPENROUTER_API_KEY` to the frontend.

### 3. Run the backend

```powershell
uvicorn app.main:app --reload --port 8000 --app-dir backend
```

- API docs: `http://localhost:8000/docs`
- Health: `http://localhost:8000/health`
- Sample: `http://localhost:8000/api/sample`

### 4. Run the frontend

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

The frontend defaults to `http://localhost:8000`. Override it with:

```dotenv
VITE_API_BASE_URL=http://localhost:8000
```

### 5. Try the sample

Click **View a sample analysis**. The sample is computed live by the same engine from the bundled demo repository in `backend/app/fixtures/demo_repo/`; it is not a hardcoded result.

Expected sample labels with the installed INT8 classifier:

| Claim | Label | Confidence |
| --- | --- | --- |
| Multi-provider LLM failover | supported | 0.48 |
| Retrieval-augmented generation pipeline | supported | 0.48 |
| Custom cross-encoder reranker | contradicted | 0.39 |
| Streaming token output | partial | 0.37 |
| Kubernetes with horizontal autoscaling | partial | 0.40 |
| LangChain agent orchestration | partial | 0.39 |

The sample currently yields 13 skills, 6 demonstrated. With the heuristic fallback (no artifacts installed), the sample instead produces supported/supported/partial/contradicted/insufficient/insufficient and still covers all four labels. The trained model does not currently produce `insufficient` on this sample; see Known limitations.

---

## Environment variables

| Variable | Default | Purpose |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | empty | Enables the optional explanation layer. |
| `OPENROUTER_MODEL` | `google/gemma-4-31b-it:free` | OpenRouter model id. |
| `OPENROUTER_BASE_URL` | `https://openrouter.ai/api/v1` | OpenRouter-compatible base URL. |
| `OPENROUTER_TIMEOUT` | `25` | Per-request timeout in seconds. |
| `OPENROUTER_MAX_TOKENS` | `900` | Explanation response cap. |
| `OPENROUTER_MAX_RETRIES` | `2` | Retry budget for 429/5xx responses. |
| `GITHUB_TOKEN` | empty | Optional; raises the anonymous GitHub rate limit for repository ingestion. |
| `GITHUB_API` | `https://api.github.com` | GitHub API base URL. |
| `GITHUB_CLIENT_ID` | empty | GitHub OAuth App client id. |
| `GITHUB_CLIENT_SECRET` | empty | GitHub OAuth App client secret. Backend only. |
| `GITHUB_OAUTH_REDIRECT_URI` | `https://jobyn-ai.onrender.com/auth/github/callback` | Must exactly match the callback URL in the GitHub OAuth App. |
| `GITHUB_OAUTH_SCOPES` | `read:user` | Minimal scopes; no repository write access is requested. |
| `SESSION_SECRET` | empty | 32+ random characters; encrypts the stateless session token. Rotating it signs everyone out. |
| `SESSION_TTL_SECONDS` | `2592000` | Session lifetime (30 days). |
| `REQUIRE_GITHUB_AUTH` | `true` | Require a GitHub session and push access to every submitted repository. Set `false` only for local UI work. |
| `FRONTEND_ORIGINS` | `*` | Comma-separated CORS origins. Set explicitly in production. OAuth return URLs are restricted to these origins. |
| `APP_URL` | `https://jobyn.ai` | Sent as the OpenRouter referer/title metadata. |
| `MODEL_DIR` | `backend/models/claim_classifier` | Classifier artifact directory. |
| `MODEL_ARTIFACT_URL` | empty | HTTPS zip used by `scripts/fetch_model.py` at build time. |
| `CLASSIFIER_MAX_LENGTH` | `256` | Tokenizer truncation length. |
| `CLASSIFIER_THREADS` | `1` | ONNX intra-op threads. |
| `EMBEDDING_BACKEND` | `tfidf` | Retrieval backend label. |
| `SKILL_SIMILARITY_THRESHOLD` | `0.16` | Skill matching threshold. |
| `MAX_REPOS` | `5` | Repositories per analysis. |
| `MAX_REPO_FILES` | `90` | Files inspected per repository. |
| `MAX_FILE_BYTES` | `180000` | Per-file cap. |
| `MAX_REPO_TOTAL_BYTES` | `4500000` | Per-repository byte cap. |
| `MAX_RESUME_BYTES` | `4000000` | Resume upload cap (4 MB). |
| `MAX_REQUEST_BYTES` | `8000000` | Whole-request cap. |
| `MAX_CLAIMS` | `8` | Claims assessed per request. |
| `MAX_SKILLS` | `36` | Skill nodes returned. |
| `MAX_EVIDENCE_CHUNKS` | `240` | Retrieval chunk cap. |
| `MAX_CONCURRENT_ANALYSES` | `2` | In-process analysis semaphore. |
| `FETCH_CONCURRENCY` | `6` | Concurrent GitHub file fetches. |
| `LOG_LEVEL` | `INFO` | Backend log level. |
| `VITE_API_BASE_URL` | `http://localhost:8000` | Frontend API base URL. |

---

## API

| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/` | Service identity and links. |
| `GET` | `/health` | Version, classifier status, LLM status, memory, training status. |
| `GET` | `/api/meta` | Public limits, labels, classifier training status. |
| `GET` | `/api/sample` | Live sample analysis from the bundled demo repository. |
| `GET` | `/auth/github/start` | Redirects to GitHub OAuth. Accepts an allow-listed `return_to`. |
| `GET` | `/auth/github/callback` | Exchanges the OAuth code and redirects to the frontend with an encrypted session fragment. |
| `GET` | `/api/auth/me` | Returns the signed-in GitHub profile. Requires `Authorization: Bearer <session>`. |
| `GET` | `/api/auth/repos` | Lists repositories the signed-in account can push to. |
| `POST` | `/api/auth/logout` | Stateless logout acknowledgement; the browser deletes the token. |
| `POST` | `/api/analyze` | Multipart upload: `resume` file + `repos` newline/comma-separated URLs. |

`POST /api/analyze` validates the resume, checks that the signed-in GitHub account can push to every submitted repository, fetches public repositories, and returns `AnalysisResult` with resume summary, repositories, skills, claims, engine metadata, and warnings. Set `REQUIRE_GITHUB_AUTH=false` only for local UI work without an OAuth callback.

### GitHub OAuth setup

1. Create an OAuth App at `https://github.com/settings/developers`.
2. Set **Authorization callback URL** to `https://jobyn-ai.onrender.com/auth/github/callback` (or override `GITHUB_OAUTH_REDIRECT_URI`).
3. Set `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, and a random `SESSION_SECRET` on the backend host.
4. Keep `REQUIRE_GITHUB_AUTH=true` in production and `FRONTEND_ORIGINS=https://jobyn-v2.vercel.app` so the callback can only return to the real frontend.

---

## How an analysis runs

1. **Resume extraction** — PDF text via PyMuPDF, or UTF-8 text/Markdown. Empty, oversized, or scanned PDFs are rejected with actionable errors.
2. **Claim extraction** — deterministic sentence selection around implementation verbs and technical hints. No LLM required.
3. **Repository ingestion** — only public GitHub URLs; bounded file count, size, and total bytes; binary/vendor/build directories skipped; prompt-injection patterns neutralised; repository content is never executed.
4. **Evidence chunking** — source, README, and dependency files become overlapping chunks with file path, line start, and source URL.
5. **Retrieval** — pure-Python TF-IDF cosine search returns the top excerpts per claim. Source-code excerpts are preferred when ordering evidence.
6. **Classification** — the local classifier labels the claim and returns confidence, method, and rationale. The heuristic fallback is explicitly marked uncalibrated.
7. **Skill DNA** — resume claims and implementation patterns merge into evidence levels. Advanced capabilities require implementation-level evidence.
8. **Explanation layer** — if OpenRouter is configured, it receives only the claim and retrieved excerpts and writes explanation text. It never assigns labels or confidence. Malformed responses are discarded.
9. **Response + cleanup** — the API returns the evidence ledger; the temporary workspace is removed.

---

## Classifier and training

The production classifier is a compact cross-encoder (`cross-encoder/ms-marco-MiniLM-L-6-v2`, roughly 22M parameters), fine-tuned for four labels:

```text
supported, partial, insufficient, contradicted
```

Training uses 30 epochs on the grouped synthetic dataset, keeps the best validation checkpoint by macro F1, fits a single temperature on validation NLL, exports ONNX, and applies dynamic INT8 quantization.

### Current status

The INT8 artifacts are installed locally and the backend reports `classifier_training: "ready"`. Inference uses claim/evidence pair encoding with `token_type_ids`, matching the training path.

Results from `ml/evaluate.py` on the 16-example synthetic test split (4 per class):

| Model | Accuracy | Macro F1 | Mean latency | Artifact |
| --- | --- | --- | --- | --- |
| INT8 ONNX | 0.7500 | 0.6667 | 8.32 ms | 23.7 MB |
| Fine-tuned PyTorch | 0.7500 | 0.6667 | 27.76 ms | 91.8 MB |
| Pretrained cross-encoder | 0.2500 | 0.1667 | 31.58 ms | 90.9 MB |
| TF-IDF + LogReg | 0.5000 | 0.3333 | 0.52 ms | 35.9 KB |

Per-class weakness: `insufficient` recall is `0.0`; those examples are predicted as `partial`. `supported` and `contradicted` reach `1.0` F1, and `partial` reaches `0.6667` F1. The split is tiny, so treat these as a smoke benchmark, not a real-world validity claim.

The current artifacts and metrics are recorded in:

- `ml/results/evaluation.json`
- `ml/results/EVALUATION.md`
- `backend/models/claim_classifier/`

### Run training in Colab

1. Open `notebooks/jobyn_finetune_colab.ipynb` in Google Colab.
2. Run the setup and data cells. A GPU is optional; CPU works for this model.
3. Run training, calibration, ONNX export, quantization, and evaluation cells.
4. Download the artifact bundle.

### Install artifacts locally

Place these files in `backend/models/claim_classifier/`:

```text
model.onnx
tokenizer.json
labels.json
metadata.json
```

`metadata.json` carries the model version, precision, and calibration temperature. The backend loads the artifacts once at startup. If they are absent, it falls back to the heuristic baseline and never presents heuristic output as model output.

### Evaluate

```powershell
python ml/evaluate.py --data ml/data --checkpoint ml/results/checkpoints/finetuned --onnx backend/models/claim_classifier
```

This writes real metrics to `ml/results/evaluation.json` and `ml/results/EVALUATION.md`. If the checkpoint or ONNX artifacts are missing, it writes an explicit `pending` result instead of inventing numbers.

### Deploy artifacts to Render

Published V2 artifact:

```text
https://github.com/vrbeirer/Jobyn_ai/releases/download/v2.0.0/jobyn-classifier-int8.zip
SHA256: 978A73637498747CA39340E9004F87BE3387656FCE99CFE776192669D7138303
```

Set `MODEL_ARTIFACT_URL` to that URL. The Render build command runs `scripts/fetch_model.py`, which downloads the zip, rejects non-HTTPS URLs, caps the download at 80 MB, blocks path traversal, and verifies the required files. If the variable is unset, the build succeeds and the API uses the baseline.

---

## Deployment

### Backend on Render

Live: `https://jobyn-ai.onrender.com`

The existing `Jobyn.ai` service now runs the V2 Python runtime on branch `v2` (previously the V1 Docker service on `main`). The service is configured with:

- Build: `pip install --no-cache-dir -r backend/requirements.txt && python scripts/fetch_model.py`
- Start: `uvicorn app.main:app --host 0.0.0.0 --port $PORT --workers 1 --app-dir backend`
- Health check: `/health`
- Plan: free
- One worker by design; concurrency is bounded in-process.

`render.yaml` keeps the equivalent configuration for new Blueprint deployments (Oregon). The live service is in Singapore because that was its original region.

Set these secrets in the Render dashboard:

- `MODEL_ARTIFACT_URL` (set to the published URL above)
- `OPENROUTER_API_KEY` (optional; required for LLM explanations)
- `GITHUB_TOKEN` (optional)
- `FRONTEND_ORIGINS` (required; comma-separated Vercel origins)
- `APP_URL`

After deploy, open `https://jobyn-ai.onrender.com/health` and confirm `"training_status": "ready"`.

### Frontend on Vercel

Live: `https://jobyn-v2.vercel.app`

- Vercel project: `jobyn-ai-v2`
- Root directory: `frontend`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `VITE_API_BASE_URL=https://jobyn-ai.onrender.com`
- Environment variable: `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`

`frontend/vercel.json` provides SPA rewrites and basic security headers.

### Post-deploy smoke test

1. `GET https://<render-service>/health` returns `status: ok`.
2. The Vercel frontend loads with no console errors.
3. **View a sample analysis** returns the six sample claims. With the installed INT8 classifier it currently emits `supported`, `partial`, and `contradicted`; the heuristic fallback covers all four labels.
4. A live analysis with one public repository returns source links and evidence excerpts.
5. If OpenRouter is configured, explanations appear; labels remain identical when it is disabled.

---

## Verification

Verified locally on Windows:

| Check | Result |
| --- | --- |
| Backend tests | `44 passed` |
| Frontend production build | `301.40 kB` JS / `94.62 kB` gzip; `23.36 kB` CSS / `5.35 kB` gzip |
| Sample engine | 13 skills, 6 demonstrated; trained sample: supported, partial, contradicted |
| Memory, INT8 classifier | 66.8 MB → 157.7 MB RSS, delta 90.9 MB |
| INT8 test latency | 8.32 ms mean / 13.57 ms p95 on 16 examples |
| Visual QA | 1440×900, 768×1024, 390×844; no horizontal overflow; no console or network errors |

The memory measurement uses `scripts/measure_memory.py` with the installed INT8 classifier on Windows, not the Render server. Evaluation peak RSS across all four benchmark models was `438.8 MB`; the INT8-only sample path is `157.7 MB` RSS, which is the production-relevant number. The trained test accuracy and macro F1 are reported above.

---

## Security and privacy

- No accounts, sessions, database, or analytics.
- Resume files are processed in memory; the temporary analysis workspace is deleted after the request.
- Repository content is treated as untrusted data and is never executed.
- Prompt-injection patterns are neutralised before any optional LLM call.
- The optional LLM receives only the claim and retrieved excerpts, not the full resume.
- Upload size, repository count, file count, and per-file size are capped.
- Secrets stay on the backend; only `VITE_API_BASE_URL` is public.
- CORS is configurable and should be restricted to the deployed frontend origin.

---

## Design notes

The frontend uses a “provenance lab” identity rather than a generic dashboard:

- Cool paper surface, deep pine ink, cobalt signal accent, verified green, caution amber.
- Space Grotesk display type, IBM Plex Sans body, IBM Plex Mono for evidence and provenance.
- Evidence gutter and receipt-style claim rows; source-first excerpts.
- No warm-cream serif template, no acid-green gradient, no bento-card grid.
- Text/background pairs were checked against WCAG contrast targets.
- Reduced-motion support and keyboard-visible focus states.

---

## Known limitations

- The INT8 classifier is trained and evaluated on a 16-example synthetic test split. `insufficient` recall is `0.0`; the model often collapses `insufficient` into `partial`, and the current demo sample mislabels streaming and reranker. Treat it as a smoke-tested baseline, not a production-validated hiring tool.
- The heuristic fallback is intentionally conservative and is used when classifier artifacts are absent.
- The synthetic dataset is small, English-only, and Python/JavaScript-centric. It cannot establish real-world hiring validity.
- GitHub ingestion depends on public API rate limits; a token raises the ceiling.
- Scanned/image-only PDFs require a text-based export.
- No authentication or persistence is intentional for this version.
- No candidate ranking, rejection, or recommendation is produced.
- Model artifacts are not committed to git.

### Next steps

1. Improve `insufficient` recall with more varied negative/irrelevant evidence and optional class-bias calibration; re-run `ml/evaluate.py`.
2. Add a consented, real-world evaluation set; keep synthetic and real results separate.
3. Add CI for backend tests, frontend build, the sample contract, and ML evaluation.
4. Re-measure INT8 RSS and p95 latency on the Render free tier.
5. Publish the 23 MB INT8 artifact through `MODEL_ARTIFACT_URL` for deployment.
6. Add a license before distributing the project.

---

## V1

The original Flask/OpenAI implementation is preserved in `legacy/` for reference. It is not part of the V2 runtime or deployment.
