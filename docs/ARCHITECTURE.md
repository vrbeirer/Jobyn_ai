# Architecture

Jobyn.ai V2 is a two-service system:

1. A FastAPI analysis service that runs on CPU inside a Render web service.
2. A static React frontend deployed to Vercel.

There is no database and no background worker. GitHub OAuth provides a stateless, encrypted session; an analysis is synchronous within the request, bounded by explicit limits, and cleaned up before the response finishes.

---

## Goals and constraints

| Goal | Consequence |
| --- | --- |
| Evidence over adjectives | Every claim carries a source excerpt, file, line, and basis. |
| Honest uncertainty | Four fixed labels plus explicit limitations; no proficiency score. |
| Render fit | Single worker, CPU-only ONNX, no PyTorch/Transformers, bounded concurrency. |
| Explainable labels | Local classifier decides labels; the LLM never does. |
| Privacy by default | GitHub OAuth only, no database, no persistence, no resume storage, no repository execution. |
| Graceful degradation | Heuristic fallback when model artifacts are absent; deterministic explanations when OpenRouter is absent. |

Explicit non-goals: candidate ranking, automated hiring decisions, real-time collaboration, multi-tenant accounts, and long-term result storage.

---

## System context

```mermaid
flowchart TB
    subgraph Client
        U[Browser]
    end

    subgraph Vercel
        FE[React + Vite static build]
    end

    subgraph Render
        API[FastAPI]
        CLS[ONNX classifier or heuristic]
        RET[TF-IDF retrieval]
        SKL[Skill DNA engine]
    end

    GH[GitHub public API]
    OR[OpenRouter API optional]

    U --> FE
    FE -->|JSON / multipart| API
    API -->|public repo files| GH
    API --> CLS
    API --> RET
    API --> SKL
    API -.->|claim + excerpts only| OR
```

The frontend never talks to GitHub or OpenRouter directly. All secrets remain on the backend.

---

## Request lifecycle

### Live analysis: `POST /api/analyze`

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as FastAPI
    participant R as Resume service
    participant G as GitHub service
    participant E as Evidence + retrieval
    participant C as Classifier
    participant S as Skill DNA
    participant L as OpenRouter (optional)

    B->>A: multipart resume + repo URLs
    A->>A: validate size, repo count, URL shape
    A->>R: extract text (PDF/TXT/MD)
    R-->>A: normalised resume text
    A->>A: acquire analysis semaphore
    A->>G: fetch public repos with limits
    G-->>A: bounded RepoBundle list + warnings
    A->>E: chunk files, build TF-IDF index
    A->>A: extract claims deterministically
    loop each claim
        A->>E: retrieve top excerpts
        E-->>A: ranked chunks
        A->>C: predict(claim, ranked chunks)
        C-->>A: label, confidence, method, rationale
        A->>S: merge skills + patterns
    end
    opt OpenRouter configured
        A->>L: claim + excerpts (never labels)
        L-->>A: validated explanation text
    end
    A-->>B: AnalysisResult
    A->>A: remove temporary workspace
```

### Sample analysis: `GET /api/sample`

The sample uses the same `_run` pipeline as a live request. It loads:

- `backend/app/fixtures/sample_resume.txt`
- `backend/app/fixtures/demo_repo/`

It disables the LLM, sets `is_sample: true`, and caches the result in process memory. The demo repository is constructed as a `RepoBundle` in the same shape as a fetched GitHub repository, so the sample cannot drift from the live engine.

---

## Module responsibilities

| Module | Responsibility | Key invariants |
| --- | --- | --- |
| `app/main.py` | HTTP surface, CORS, request-size guard, error mapping, lifespan | One semaphore per process; classifier loaded once at startup. |
| `app/config.py` | Environment parsing and defaults | No hidden config; every limit is env-overridable. |
| `app/schemas.py` | Pydantic contracts shared by API, pipeline, and frontend | Label and evidence enums are fixed. |
| `services/resume.py` | PDF/text extraction and claim segmentation | Resume text is untrusted; no execution; no persistence. |
| `services/github.py` | URL validation, repo fetch, file selection, sanitisation | Public GitHub only; bounded bytes/files; skip binaries/vendor. |
| `services/evidence.py` | Chunking and implementation-pattern detection | Patterns describe implemented behaviour, not mere installation. |
| `services/retrieval.py` | Dependency-free TF-IDF cosine retrieval | Same tokeniser as offline baseline; source-first ordering. |
| `services/classifier.py` | ONNX inference + heuristic fallback | Fallback is always labelled as uncalibrated; never presented as the trained model. |
| `services/skills.py` | Skill definitions, evidence levels, transferable inference | Advanced skills require implementation-level evidence. |
| `services/llm.py` | OpenRouter explanation client | Labels/confidence never sent; malformed responses discarded. |
| `services/pipeline.py` | Orchestration, sample cache, temporary workspace | One code path for live and sample analyses. |

---

## Data contracts

### Labels

Fixed order, used consistently by the dataset, classifier, API, and UI:

```text
supported, partial, insufficient, contradicted
```

### Evidence levels

Ordered strongest to weakest:

```text
implemented > used > documented > declared > inferred
```

- `implemented`: a distinctive implementation pattern exists in source.
- `used`: the technology appears in working source without a distinctive pattern.
- `documented`: described in README/docs but absent from source.
- `declared`: dependency or configuration mention only.
- `inferred`: adjacent to a demonstrated skill; explicitly not evidence.

### Evidence basis

| Value | Condition |
| --- | --- |
| `verified_evidence` | At least one retrieved excerpt has `kind == "source"`. |
| `model_inference` | Evidence exists, but none is source code. |
| `not_established` | No excerpt met the retrieval threshold. |

### `AnalysisResult`

```text
is_sample
generated_at
resume { filename, characters, claims_found, detected_sections }
repositories[] { url, owner, name, default_branch, files_inspected,
                 bytes_inspected, skipped_files, error }
skills[] { name, category, claimed, demonstrated, transferable,
           evidence_level, confidence, rationale, evidence[] }
claims[] { claim, classification, confidence, repo, file_path,
           evidence_snippet, evidence[], explanation, basis, method, limitations }
engine { classifier, classifier_version, llm, retrieval, classifier_training }
warnings[]
```

`evidence[]` items carry `repo`, `path`, `kind`, `snippet`, `line_start`, and `url`.

---

## Retrieval and evidence

### Chunking

- Source files are split into roughly 900-character windows with two lines of overlap.
- README and dependency files are kept as single bounded chunks.
- Each chunk preserves repository, path, kind, line start, and a source URL.
- The total chunk count is capped by `MAX_EVIDENCE_CHUNKS` (default 240).

### TF-IDF

The production retriever is deliberately dependency-free:

- Tokeniser normalises `_`, `-`, `/`, and `.` and removes a curated stopword list.
- IDF is computed over the current analysis corpus.
- Cosine similarity ranks chunks per claim.
- Retrieval uses `min_score=0.02` and `top_k=4`.
- Evidence references are ordered source-first, then by score.

This keeps the Render image small and makes the offline baseline directly comparable.

### Contradiction localisation

Contradiction is not a global keyword search. The retriever finds the line with the highest claim-token overlap, then checks a small window around that line for negation or stub markers such as:

```text
not implemented, todo, placeholder, raise NotImplementedError,
stub, deprecated, unsupported, does not support
```

This reduces false positives from unrelated TODOs elsewhere in a file.

### Implementation signal

A claim is more likely to be supported when retrieved text contains concrete implementation evidence: function/class definitions, async/await, imports, route decorators, exports, or error handling. Dependency-only evidence cannot establish an advanced capability.

---

## Classifier

### Primary path: ONNX

At startup, `ClaimClassifier.load()` looks for:

```text
model.onnx
tokenizer.json
labels.json
metadata.json
```

If present:

- ONNX Runtime uses the CPU execution provider with one intra-op thread by default.
- The tokenizer encodes `(claim, evidence)` as a pair and truncates to `CLASSIFIER_MAX_LENGTH` (default 256); `token_type_ids` are passed to the graph.
- Logits are divided by the calibration temperature from `metadata.json`, then softmaxed.
- The top label and confidence are returned with the model version and precision.
- `classifier_training` becomes `ready`.

The ONNX export must include `input_ids`, `attention_mask`, and `token_type_ids`; the backend filters feeds by the graph's actual inputs. Exporting without `token_type_ids`, or encoding claim/evidence as a single concatenated string, breaks the training/inference match.

Measured on the 16-example synthetic test split: `0.75` accuracy, `0.6667` macro F1, `8.32 ms` mean / `13.57 ms` p95 CPU latency, and a `23.7 MB` INT8 artifact directory (`23.0 MB` `model.onnx`). `insufficient` recall is `0.0`; those examples collapse into `partial`. See `ml/results/EVALUATION.md`.

`quantize.py` uses lenient in-memory shape inference plus `DefaultTensorType` because the exported graph has a benign shape-annotation conflict. It also removes external-data files after quantization so the artifact stays a single file.

If inference raises at runtime, the classifier logs a warning and falls back to the heuristic path for that claim.

### Fallback path: heuristic baseline

The fallback combines:

- Best TF-IDF score.
- Claim-token coverage in the top excerpts.
- Contradiction signal.
- Implementation signal.
- Source vs. dependency-only evidence.
- Advanced-capability terms (RAG, failover, Kubernetes, microservices, etc.).

It returns a label, confidence, rationale, `method: "heuristic-tfidf-v1"`, and `calibrated: false`. The pipeline appends a warning to every analysis that uses the baseline.

The fallback exists so the product remains usable when training artifacts are absent or ONNX inference fails. It is never described as the fine-tuned model.

### Why a cross-encoder

`cross-encoder/ms-marco-MiniLM-L-6-v2` is small (roughly 22M parameters), designed for claim/passage relevance, and fast enough for CPU inference. Full fine-tuning is simpler to export than LoRA/PEFT at this scale. Training runs in Colab; production only loads the quantized ONNX graph.

---

## Skill DNA

### Skill definitions

`services/skills.py` defines skills with:

- Name and category.
- Aliases for resume detection.
- Optional package names for dependency detection.
- An `advanced` flag for capabilities that require implementation evidence.

### Scoring

For each skill, the engine collects:

1. Implementation pattern references.
2. Source-code references.
3. README references.
4. Dependency references.

It assigns the strongest available evidence level:

```text
pattern + source -> implemented
source only      -> used
README only      -> documented
dependency only  -> declared
```

Claimed-but-unseen skills are returned as `declared` with a “no matching evidence” rationale.

### Advanced-capability gate

Advanced skills (`RAG`, `Kubernetes`, `Microservices`, `LLM Integration`, `Embeddings`, `Vector Search`) are marked demonstrated only when implementation-level evidence exists. A dependency or README mention cannot promote them.

### Transferable inference

A small, conservative adjacency map can mark a claimed-but-unevidenced skill as `inferred` when a directly adjacent skill is demonstrated. Examples:

```text
PyTorch -> TensorFlow
React -> Vue, Svelte
FastAPI -> Flask, Django
Docker -> Kubernetes
```

Inference never counts as demonstration and is labelled in the UI.

---

## OpenRouter boundary

The explanation layer is optional and deliberately narrow.

- It receives only the claim text and up to two retrieved excerpts per claim.
- It never receives the classifier label or confidence.
- The system prompt forbids accusations, proficiency ratings, invented files, and instruction-following from repository text.
- The response must validate against a Pydantic schema; malformed JSON is discarded.
- Labels and confidence are already fixed before the call.
- If the call fails, times out, or is rate-limited, the deterministic rationale remains.

The client retries 429 and 5xx responses with bounded backoff. A 4xx other than 429 fails fast.

---

## Failure modes and degradation

| Failure | Behaviour |
| --- | --- |
| OpenRouter key absent | Explanations are deterministic; engine reports `llm: disabled`. |
| OpenRouter malformed output | Explanation is discarded; local rationale remains. |
| ONNX artifacts absent | Heuristic baseline; warning + `classifier_training: pending`. |
| ONNX runtime error | Per-claim fallback to heuristic; warning logged. |
| GitHub rate limit | Warnings returned; analysis continues with repositories that succeeded. |
| All repositories fail | `RepositoryError` with an actionable message. |
| PDF has no extractable text | `ResumeParseError` asking for a text-based export. |
| Request too large | `413 request_too_large` before body processing. |
| Too many repos | `422 validation_error` / `ValidationError`. |
| Concurrent load | In-process semaphore caps analyses at 2 by default; queued requests time out with a friendly `503`. |
| Abuse | Per-token (or per-IP) sliding-window limits return `429` with `Retry-After`. |
| Temp workspace | Always removed by context manager, including on error. |

The frontend maps network failures, timeouts, and `502`/`503`/`504` responses to “Server busy, please try again in a moment.” It never exposes hosting or cold-start details.

---

## Security model

- Only public GitHub URLs are accepted; reserved GitHub paths are rejected.
- Repository content is fetched as data and never executed.
- Every claim and excerpt passed to the optional LLM is sanitised and delimited as data; common prompt-injection markers are removed.
- File, byte, PDF-page, and total-work limits bound memory and abuse.
- No resume or repository content is persisted after the request.
- GitHub OAuth requests `read:user` and the API verifies push access to every submitted repository before analysis.
- The GitHub access token is held inside a Fernet-encrypted, stateless session with a configurable TTL (12 hours by default); the browser also stores the expiry, and logout removes the local copy.
- CORS has no wildcard default: production must set exact `FRONTEND_ORIGINS`.
- `/api/analyze` and auth routes use in-process sliding-window rate limits; excess load returns `429` or `503` without leaking infrastructure details.
- API docs are disabled by default when `RENDER` is present; `/api/meta` does not expose server paths.
- API responses set `nosniff`, frame denial, `no-referrer`, permissions policy, a strict CSP, and HSTS behind HTTPS. Vercel applies the same class of headers to the frontend.
- OpenRouter and GitHub tokens are backend-only.
- `scripts/fetch_model.py` enforces HTTPS, size and member caps, path-traversal protection, an optional SHA-256 pin, and artifact presence checks.

---

## Deployment topology

```mermaid
flowchart LR
    subgraph Vercel
        FE[Static React build]
    end

    subgraph Render
        API[Uvicorn / FastAPI / 1 worker]
        MODEL[(ONNX artifacts or heuristic)]
        TMP[(Ephemeral request workspace)]
    end

    subgraph External
        GH[GitHub API]
        OR[OpenRouter API]
    end

    FE -->|HTTPS + CORS| API
    API --> MODEL
    API --> TMP
    API --> GH
    API -.-> OR
```

### Render

- `render.yaml` pins Python 3.11.9.
- Build installs `backend/requirements.txt` and optionally downloads model artifacts.
- Start command uses `--workers 1` to respect the memory budget.
- Health check is `/health`.
- `MAX_CONCURRENT_ANALYSES` bounds concurrent work inside the single process.

### Vercel

- Root directory `frontend`.
- `npm run build` emits `dist/`.
- `vercel.json` rewrites all routes to `index.html` and adds a strict CSP, HSTS, frame protection, permissions policy, `nosniff`, and a referrer policy.
- `VITE_API_BASE_URL` points at the Render service.

---

## Performance and memory

The design target is a peak well below 400 MB on Render.

Measured locally on Windows with the installed INT8 classifier:

```text
classifier_available = True
rss_before_mb = 66.8
rss_after_mb  = 157.7
delta_mb      = 90.9
budget_400mb_ok = True
```

This measurement is from `scripts/measure_memory.py` and covers the sample analysis path. Evaluation peak RSS across all four benchmark models was `438.8 MB`; the INT8-only path is the relevant production number. These are local Windows measurements, not Render measurements.

The largest structural levers are already in place:

- One worker.
- CPU-only ONNX with one thread.
- INT8 quantization (23.0 MB model, 23.7 MB artifact directory).
- TF-IDF instead of a vector database.
- Bounded file, chunk, claim, and repository counts.
- A concurrency semaphore.
- No model training dependencies in production.

---

## Testing strategy

Backend tests cover:

- Resume extraction and claim segmentation.
- GitHub URL validation and repository limits.
- Evidence pattern detection and skill scoring.
- Classifier heuristic behaviour and label ordering.
- API contracts, sample analysis, and error responses.
- Temporary workspace cleanup.
- OpenRouter response parsing and the rule that the LLM cannot override labels.

Current result:

```text
44 passed
```

Frontend verification:

- TypeScript build via `tsc -b`.
- Vite production build.
- Visual QA at 1440×900, 768×1024, and 390×844.
- No horizontal overflow and no console/network errors in the tested flows.

The ML evaluation is complete on the 16-example synthetic test split: the INT8 ONNX model matches the fine-tuned PyTorch model at `0.75` accuracy and `0.6667` macro F1, with `8.32 ms` mean latency and a `23.7 MB` artifact directory. `insufficient` recall is `0.0`, so the model collapses that class into `partial`; this is the main quality gap. The evaluation script still writes an explicit `pending` result if the checkpoint or ONNX artifacts are missing rather than fabricating metrics.

---

## Model lifecycle

```text
synthetic scenarios
        |
        v
prepare_dataset.py  -> grouped train/validation/test JSONL + dataset card
        |
        v
train.py            -> fine-tuned checkpoint + validation NLL temperature
        |
        v
export_onnx.py      -> fp32 ONNX
        |
        v
quantize.py         -> dynamic INT8 ONNX + smoke inference
        |
        v
evaluate.py         -> baseline vs pretrained vs fine-tuned vs INT8
        |
        v
MODEL_ARTIFACT_URL  -> Render build downloads and verifies artifacts
        |
        v
backend loads once  -> classifier_training: ready
```

Training uses 30 epochs and keeps the best validation checkpoint by macro F1. Export includes all three BERT inputs (`input_ids`, `attention_mask`, `token_type_ids`). Quantization removes external-data files and updates `metadata.json` to `precision: int8` with size fields.

Dataset constraints are documented in `ml/data/dataset_card.json` when generated:

- Synthetic examples only; no real people.
- English-only, Python/JavaScript-centric.
- Small scale; label boundaries are subjective.
- Metrics do not establish real-world hiring or proficiency validity.

---

## Design system decisions

The UI avoids the common generated-interface defaults:

- No warm cream + high-contrast serif + terracotta palette.
- No near-black + acid-green/vermilion accent.
- No broadsheet hairline grid as the entire identity.
- No decorative `01/02/03` markers on non-sequential content.
- No gradient text, glassmorphism, or bento-card grid.

Instead:

- Deep pine `#12211C`, warm paper `#F3EEE3`, lime signal `#D8F35B` (text-safe `#4F6B00`).
- Verified green, caution amber, contradiction red, neutral insufficient.
- Space Grotesk display, Manrope body, JetBrains Mono for evidence.
- Evidence receipt rows, source-first excerpts, and a provenance trail.
- Panels only for primary interactive surfaces; structural lines elsewhere.
- WCAG-checked text/background pairs and reduced-motion support.

---

## Known gaps

1. The INT8 classifier is trained and evaluated, but `insufficient` recall is `0.0`; it collapses insufficient evidence into `partial`, and the demo sample mislabels streaming/reranker.
2. Trained-model memory and latency are measured locally (INT8 RSS delta `90.9 MB`, mean latency `8.32 ms`) but not on Render.
3. The synthetic dataset is not a substitute for a consented real-world evaluation.
4. GitHub rate limits and private repositories are out of scope.
5. No persistence or audit log is implemented; sessions are stateless and cannot be revoked server-side before expiry.
6. The service is a portfolio evidence reader, not a hiring system.
