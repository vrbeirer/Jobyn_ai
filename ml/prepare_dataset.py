"""Build the claim-to-evidence dataset used for fine-tuning and evaluation.

All examples are synthetic and written for this project. They are grouped by
underlying scenario and split by group so paraphrases of the same scenario never
appear in more than one split. See the generated dataset card for limitations.
"""

from __future__ import annotations

import argparse
import json
import random
from pathlib import Path

LABELS = ["supported", "partial", "insufficient", "contradicted"]
LABEL_ID = {label: index for index, label in enumerate(LABELS)}

CORE: list[dict[str, str]] = [
    {
        "label": "supported",
        "group": "failover",
        "claim": "Implemented multi-provider LLM failover with automatic retries across Groq and Gemini.",
        "evidence": "def generate(prompt):\n    try:\n        return call_groq(prompt)\n    except Exception:\n        return call_gemini(prompt)",
    },
    {
        "label": "supported",
        "group": "rag",
        "claim": "Built a retrieval-augmented generation pipeline with embeddings and vector search.",
        "evidence": "docs = load_documents()\nembeddings = model.encode(docs)\nindex = faiss.IndexFlatIP(embeddings.shape[1])\nindex.add(embeddings)\ncontext = retrieve(query, index)\nreturn generate(context, query)",
    },
    {
        "label": "supported",
        "group": "fastapi",
        "claim": "Developed a REST API using FastAPI with health and prediction endpoints.",
        "evidence": "@app.get('/health')\ndef health():\n    return {'status': 'ok'}\n\n@app.post('/predict')\ndef predict(payload: PredictionRequest):\n    return model.predict(payload.text)",
    },
    {
        "label": "supported",
        "group": "react",
        "claim": "Created a React dashboard with TypeScript and Tailwind CSS.",
        "evidence": "export function MetricCard({ value }: { value: number }) {\n  return <div className='rounded border p-4 text-sm'>{value}</div>;\n}",
    },
    {
        "label": "supported",
        "group": "auth",
        "claim": "Implemented JWT authentication with role-based access control.",
        "evidence": "token = jwt.decode(credentials, SECRET, algorithms=['HS256'])\nif token['role'] != 'admin':\n    raise HTTPException(status_code=403)\nreturn token",
    },
    {
        "label": "supported",
        "group": "tests",
        "claim": "Built automated tests for the API using pytest and fixtures.",
        "evidence": "@pytest.fixture\ndef client():\n    return TestClient(app)\n\ndef test_health(client):\n    response = client.get('/health')\n    assert response.status_code == 200",
    },
    {
        "label": "partial",
        "group": "rag-rerank",
        "claim": "Implemented a RAG pipeline with a custom cross-encoder reranker.",
        "evidence": "results = index.search(query_vector, top_k=4)\ncontext = '\\n'.join(documents[i] for i in results[0])\nreturn generate(context, query)",
    },
    {
        "label": "partial",
        "group": "websocket",
        "claim": "Built a real-time streaming chat interface with WebSockets.",
        "evidence": "@app.websocket('/ws')\nasync def ws(websocket: WebSocket):\n    await websocket.accept()\n    while True:\n        message = await websocket.receive_text()\n        await websocket.send_text(handle(message))",
    },
    {
        "label": "partial",
        "group": "kubernetes",
        "claim": "Deployed the service on Kubernetes with horizontal autoscaling.",
        "evidence": "apiVersion: apps/v1\nkind: Deployment\nspec:\n  replicas: 2\n  template:\n    spec:\n      containers:\n        - name: api\n          image: registry/api:1.0",
    },
    {
        "label": "partial",
        "group": "postgres",
        "claim": "Optimised PostgreSQL queries with composite indexes and query caching.",
        "evidence": "class Event(Base):\n    id = Column(Integer, primary_key=True)\n    user_id = Column(Integer, index=True)\n\nsession.query(Event).filter(Event.user_id == user_id).all()",
    },
    {
        "label": "partial",
        "group": "langchain",
        "claim": "Integrated LangChain agents with tool calling and memory.",
        "evidence": "from langchain_core.prompts import ChatPromptTemplate\nprompt = ChatPromptTemplate.from_template('{question}')\nchain = prompt | llm\nresult = chain.invoke({'question': question})",
    },
    {
        "label": "partial",
        "group": "cicd",
        "claim": "Implemented CI/CD with GitHub Actions and automated deployment.",
        "evidence": "name: tests\non: [push]\njobs:\n  test:\n    runs-on: ubuntu-latest\n    steps:\n      - uses: actions/checkout@v4\n      - run: pytest",
    },
    {
        "label": "insufficient",
        "group": "opentelemetry",
        "claim": "Implemented distributed tracing with OpenTelemetry.",
        "evidence": "@app.route('/items', methods=['GET'])\ndef list_items():\n    return jsonify([item.to_dict() for item in Item.query.all()])",
    },
    {
        "label": "insufficient",
        "group": "kafka",
        "claim": "Built a Kafka event pipeline for real-time analytics.",
        "evidence": "@app.post('/events')\ndef ingest(event: EventIn):\n    db.session.add(Event(**event.dict()))\n    db.session.commit()\n    return {'ok': True}",
    },
    {
        "label": "insufficient",
        "group": "tensorflow",
        "claim": "Deployed a TensorFlow model to production with A/B testing.",
        "evidence": "for epoch in range(epochs):\n    for batch in loader:\n        loss = criterion(model(batch.x), batch.y)\n        loss.backward()\n        optimizer.step()",
    },
    {
        "label": "insufficient",
        "group": "stripe",
        "claim": "Implemented multi-tenant SaaS billing with Stripe.",
        "evidence": "@router.get('/tenants/{tenant_id}')\ndef get_tenant(tenant_id: int):\n    return crud.get_tenant(db, tenant_id)",
    },
    {
        "label": "insufficient",
        "group": "react-native",
        "claim": "Built a mobile app with React Native.",
        "evidence": "export default function App() {\n  return <main className='p-6'>Dashboard</main>;\n}",
    },
    {
        "label": "insufficient",
        "group": "tensorrt",
        "claim": "Optimised model inference with TensorRT and INT8 calibration.",
        "evidence": "torch.onnx.export(model, dummy_input, 'model.onnx', opset_version=17)",
    },
    {
        "label": "contradicted",
        "group": "streaming",
        "claim": "Implemented streaming token output for the LLM gateway.",
        "evidence": "def stream_tokens(prompt: str):\n    raise NotImplementedError('streaming is not implemented')",
    },
    {
        "label": "contradicted",
        "group": "rate-limit",
        "claim": "Added rate limiting middleware to the API.",
        "evidence": "# TODO: rate limiting not implemented\ndef rate_limit(request):\n    return True",
    },
    {
        "label": "contradicted",
        "group": "rbac",
        "claim": "Implemented role-based access control.",
        "evidence": "def check_role(user, role: str) -> bool:\n    # TODO: RBAC not implemented\n    return True",
    },
    {
        "label": "contradicted",
        "group": "redis-cache",
        "claim": "Built a caching layer with Redis.",
        "evidence": "# cache disabled: Redis integration not implemented\ndef get_value(key):\n    return database.fetch(key)",
    },
    {
        "label": "contradicted",
        "group": "faiss",
        "claim": "Implemented vector search with FAISS.",
        "evidence": "# FAISS integration removed; falling back to keyword search\ndef search(query):\n    return keyword_search(query)",
    },
    {
        "label": "contradicted",
        "group": "ci-checks",
        "claim": "Added CI checks that run on every pull request.",
        "evidence": "# CI checks not implemented\non: workflow_dispatch\njobs:\n  build:\n    steps:\n      - run: echo 'tests disabled'",
    },
    # --- supported additions ---
    {
        "label": "supported",
        "group": "docker-multistage",
        "claim": "Containerised the API with a multi-stage Docker build producing a slim production image.",
        "evidence": "FROM node:20 AS build\nWORKDIR /app\nCOPY package*.json ./\nRUN npm ci && npm run build\n\nFROM nginx:alpine\nCOPY --from=build /app/dist /usr/share/nginx/html",
    },
    {
        "label": "supported",
        "group": "celery-jobs",
        "claim": "Implemented asynchronous background jobs with Celery and a Redis broker.",
        "evidence": "from celery import Celery\napp = Celery('tasks', broker='redis://localhost:6379/0')\n\n@app.task\ndef send_report(user_id: int):\n    return build_report(user_id)",
    },
    {
        "label": "supported",
        "group": "graphql-api",
        "claim": "Exposed a GraphQL API with a schema and resolvers for queries and mutations.",
        "evidence": "import strawberry\n\n@strawberry.type\nclass Query:\n    @strawberry.field\n    def user(self, id: int) -> User:\n        return db.get_user(id)\n\nschema = strawberry.Schema(query=Query)",
    },
    {
        "label": "supported",
        "group": "pgvector-search",
        "claim": "Built semantic search with pgvector and cosine distance queries in PostgreSQL.",
        "evidence": "CREATE TABLE documents (id SERIAL PRIMARY KEY, embedding VECTOR(384));\nSELECT id, 1 - (embedding <=> %s) AS score\nFROM documents\nORDER BY embedding <=> %s\nLIMIT 5;",
    },
    {
        "label": "supported",
        "group": "s3-uploads",
        "claim": "Added S3 file uploads using presigned URLs.",
        "evidence": "import boto3\ns3 = boto3.client('s3')\n\ndef presigned_upload(key: str):\n    return s3.generate_presigned_url(\n        'put_object',\n        Params={'Bucket': BUCKET, 'Key': key},\n        ExpiresIn=900,\n    )",
    },
    {
        "label": "supported",
        "group": "redux-state",
        "claim": "Managed React state with Redux Toolkit slices and async thunks.",
        "evidence": "import { createSlice } from '@reduxjs/toolkit';\n\nconst cart = createSlice({\n  name: 'cart',\n  initialState: { items: [] },\n  reducers: {\n    add: (state, action) => { state.items.push(action.payload); },\n  },\n});\nexport const { add } = cart.actions;",
    },
    # --- partial additions ---
    {
        "label": "partial",
        "group": "graphql-subscriptions",
        "claim": "Built a GraphQL API with real-time subscriptions and response caching.",
        "evidence": "@strawberry.type\nclass Query:\n    @strawberry.field\n    def user(self, id: int) -> User:\n        return db.get_user(id)\n\nschema = strawberry.Schema(query=Query)",
    },
    {
        "label": "partial",
        "group": "docker-ci",
        "claim": "Set up a multi-stage Docker build with automated deployment in CI.",
        "evidence": "FROM node:20 AS build\nWORKDIR /app\nCOPY . .\nRUN npm ci && npm run build\n\nFROM nginx:alpine\nCOPY --from=build /app/dist /usr/share/nginx/html",
    },
    {
        "label": "partial",
        "group": "redux-persist",
        "claim": "Managed React state with Redux Toolkit and durable offline persistence.",
        "evidence": "import { configureStore } from '@reduxjs/toolkit';\nimport cart from './cartSlice';\n\nexport const store = configureStore({ reducer: { cart } });",
    },
    {
        "label": "partial",
        "group": "s3-cdn",
        "claim": "Added S3 uploads with CloudFront CDN distribution and signed URLs.",
        "evidence": "import boto3\ns3 = boto3.client('s3')\n\ndef upload(file, key):\n    s3.put_object(Bucket=BUCKET, Key=key, Body=file.read())",
    },
    {
        "label": "partial",
        "group": "auth-mfa",
        "claim": "Implemented OAuth2 login with JWT sessions and multi-factor authentication.",
        "evidence": "from jose import jwt\n\ndef current_user(token: str):\n    payload = jwt.decode(token, SECRET, algorithms=['HS256'])\n    return payload['sub']",
    },
    {
        "label": "partial",
        "group": "testing-e2e",
        "claim": "Added unit, integration, and end-to-end tests with a coverage gate.",
        "evidence": "def test_add():\n    assert add(2, 3) == 5",
    },
    # --- insufficient additions (evidence does not address the claimed technology) ---
    {
        "label": "insufficient",
        "group": "terraform",
        "claim": "Provisioned cloud infrastructure with Terraform modules and remote state.",
        "evidence": "def format_currency(amount: float) -> str:\n    return f'${amount:,.2f}'",
    },
    {
        "label": "insufficient",
        "group": "otel-metrics",
        "claim": "Instrumented services with OpenTelemetry traces and metrics.",
        "evidence": ".card {\n  border: 1px solid #ddd;\n  border-radius: 8px;\n  padding: 16px;\n}",
    },
    {
        "label": "insufficient",
        "group": "mlops-registry",
        "claim": "Operationalised machine learning with a feature store and model registry.",
        "evidence": "def slugify(text: str) -> str:\n    return '-'.join(text.lower().split())",
    },
    {
        "label": "insufficient",
        "group": "solidity",
        "claim": "Built and tested Solidity smart contracts for token transfers.",
        "evidence": "import pandas as pd\n\ndef clean(df):\n    return df.dropna().drop_duplicates()",
    },
    {
        "label": "insufficient",
        "group": "flutter",
        "claim": "Built a cross-platform mobile app with Flutter.",
        "evidence": "#!/usr/bin/env bash\nset -euo pipefail\ntar -czf backup.tgz /var/data\necho 'backup complete'",
    },
    {
        "label": "insufficient",
        "group": "adyen",
        "claim": "Integrated Adyen payments with webhook reconciliation.",
        "evidence": "import logging\nlogging.basicConfig(level=logging.INFO)\nlogger = logging.getLogger(__name__)",
    },
    # --- contradicted additions ---
    {
        "label": "contradicted",
        "group": "graphql-off",
        "claim": "Exposed a GraphQL API for clients.",
        "evidence": "# GraphQL endpoint removed; REST only\n@app.get('/graphql')\ndef graphql_stub():\n    raise NotImplementedError('GraphQL support removed')",
    },
    {
        "label": "contradicted",
        "group": "mfa-off",
        "claim": "Added multi-factor authentication to account login.",
        "evidence": "# MFA not implemented; single-factor only\ndef verify(user, password):\n    return check_password(user, password)",
    },
    {
        "label": "contradicted",
        "group": "docker-off",
        "claim": "Containerised the application with Docker.",
        "evidence": "# Dockerfile removed; deploy runs on the host directly\ndef deploy():\n    return run_on_host()",
    },
    {
        "label": "contradicted",
        "group": "terraform-off",
        "claim": "Provisioned infrastructure with Terraform.",
        "evidence": "# Terraform modules deprecated; resources are provisioned manually\ndef provision():\n    pass  # manual setup",
    },
    {
        "label": "contradicted",
        "group": "websocket-off",
        "claim": "Built real-time WebSocket updates for the dashboard.",
        "evidence": "# WebSocket support removed; clients poll instead\ndef get_updates():\n    return poll_for_updates()",
    },
    {
        "label": "contradicted",
        "group": "s3-off",
        "claim": "Added S3 uploads for user files.",
        "evidence": "# S3 disabled: uploads not implemented\ndef upload(file):\n    raise NotImplementedError('S3 upload not implemented')",
    },
]

VERBS = [
    ("Implemented", "Built"),
    ("Built", "Developed"),
    ("Developed", "Engineered"),
    ("Created", "Built"),
    ("Integrated", "Wired"),
    ("Optimised", "Improved"),
    ("Optimized", "Improved"),
    ("Added", "Introduced"),
]


def paraphrase(claim: str) -> str:
    for source, target in VERBS:
        if claim.startswith(source + " "):
            return target + claim[len(source) :]
    return "Delivered a project where I " + claim[0].lower() + claim[1:]


def variants(core: dict[str, str]) -> list[dict[str, str]]:
    claim, evidence = core["claim"], core["evidence"]
    par = paraphrase(claim)
    return [
        {"claim": claim, "evidence": evidence},
        {"claim": par, "evidence": evidence},
        {"claim": claim, "evidence": "File: src/module.py\n" + evidence},
        {"claim": par, "evidence": evidence + "\n# reviewed and merged"},
    ]


def build(seed: int = 42) -> tuple[dict[str, list[dict]], dict]:
    rows: list[dict] = []
    for core in CORE:
        for index, variant in enumerate(variants(core)):
            rows.append(
                {
                    "id": f"{core['group']}-{index}",
                    "claim": variant["claim"],
                    "evidence": variant["evidence"],
                    "label": core["label"],
                    "label_id": LABEL_ID[core["label"]],
                    "group": core["group"],
                    "synthetic": True,
                }
            )

    groups = sorted({row["group"] for row in rows})
    group_label = {core["group"]: core["label"] for core in CORE}
    rng = random.Random(seed)

    split_groups: dict[str, set[str]] = {"train": set(), "validation": set(), "test": set()}
    for label in LABELS:
        label_groups = [group for group in groups if group_label[group] == label]
        rng.shuffle(label_groups)
        n = len(label_groups)
        n_train = max(1, int(round(n * 0.67)))
        n_val = max(1, int(round(n * 0.17)))
        if n_train + n_val >= n:
            n_train = max(1, n - 2)
            n_val = 1
        split_groups["train"].update(label_groups[:n_train])
        split_groups["validation"].update(label_groups[n_train : n_train + n_val])
        split_groups["test"].update(label_groups[n_train + n_val :])

    splits = {
        name: [row for row in rows if row["group"] in members]
        for name, members in split_groups.items()
    }

    card = {
        "name": "jobyn-claim-evidence-synthetic-v1",
        "labels": LABELS,
        "seed": seed,
        "splits": {
            name: {
                "examples": len(items),
                "groups": len({item["group"] for item in items}),
                "label_counts": {label: sum(1 for i in items if i["label"] == label) for label in LABELS},
            }
            for name, items in splits.items()
        },
        "source": "Hand-written synthetic scenarios augmented with deterministic paraphrases.",
        "license": "CC0-1.0 for the synthetic examples.",
        "limitations": [
            "All examples are synthetic and authored for this project; none are real candidates.",
            "English-only and heavily Python/JavaScript oriented.",
            "Small scale; not a substitute for a professionally annotated benchmark.",
            "Label boundaries (supported vs partial) are inherently subjective.",
            "Paraphrase augmentation may leak surface patterns; group splits prevent scenario leakage.",
            "Metrics on this dataset do not establish real-world hiring or proficiency validity.",
        ],
    }
    return splits, card


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--out", default="ml/data")
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    splits, card = build(args.seed)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    for name, items in splits.items():
        with (out / f"{name}.jsonl").open("w", encoding="utf-8") as handle:
            for item in items:
                handle.write(json.dumps(item, ensure_ascii=False) + "\n")
    (out / "dataset_card.json").write_text(json.dumps(card, indent=2), encoding="utf-8")
    print(json.dumps(card["splits"], indent=2))


if __name__ == "__main__":
    main()
