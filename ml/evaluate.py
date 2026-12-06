"""Benchmark baselines, the fine-tuned transformer and the quantized ONNX model.

Nothing here is hardcoded. If the Colab artifacts are absent the script writes an
explicitly pending evaluation file and report instead of inventing numbers.
"""

from __future__ import annotations

import argparse
import gc
import json
import os
import pickle
import time
from datetime import datetime, timezone
from pathlib import Path

os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

LABELS = ["supported", "partial", "insufficient", "contradicted"]


def load_jsonl(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as handle:
        return [json.loads(line) for line in handle if line.strip()]


def rss_mb() -> float | None:
    try:
        import psutil

        return round(psutil.Process().memory_info().rss / 1_048_576, 1)
    except Exception:
        return None


def dir_size(path: Path) -> int:
    return sum(item.stat().st_size for item in path.rglob("*") if item.is_file())


def load_metadata(directory: Path) -> dict:
    path = directory / "metadata.json"
    if not path.exists():
        return {}
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def apply_class_bias(logits, bias) -> list[float]:
    """Add the per-class calibration offsets recorded in ``metadata.json``."""
    values = [float(x) for x in logits]
    if isinstance(bias, list):
        values = [value + float(bias[i]) for i, value in enumerate(values) if i < len(bias)]
    return values


def metric_block(y_true: list[int], y_pred: list[int]) -> dict:
    from sklearn.metrics import (
        accuracy_score,
        confusion_matrix,
        precision_recall_fscore_support,
    )

    labels = list(range(len(LABELS)))
    precision, recall, f1, support = precision_recall_fscore_support(
        y_true, y_pred, labels=labels, average=None, zero_division=0
    )
    precision_macro, recall_macro, macro_f1, _ = precision_recall_fscore_support(
        y_true, y_pred, labels=labels, average="macro", zero_division=0
    )
    _, _, weighted_f1, _ = precision_recall_fscore_support(
        y_true, y_pred, labels=labels, average="weighted", zero_division=0
    )
    return {
        "accuracy": round(float(accuracy_score(y_true, y_pred)), 4),
        "precision_macro": round(float(precision_macro), 4),
        "recall_macro": round(float(recall_macro), 4),
        "macro_f1": round(float(macro_f1), 4),
        "weighted_f1": round(float(weighted_f1), 4),
        "per_class": {
            LABELS[i]: {
                "precision": round(float(precision[i]), 4),
                "recall": round(float(recall[i]), 4),
                "f1": round(float(f1[i]), 4),
                "support": int(support[i]),
            }
            for i in labels
        },
        "confusion_matrix": confusion_matrix(y_true, y_pred, labels=labels).tolist(),
    }


def measure(predict_one, rows: list[dict]) -> tuple[list[int], dict]:
    import numpy as np

    predictions: list[int] = []
    times: list[float] = []
    for row in rows:
        start = time.perf_counter()
        predictions.append(int(predict_one(row)))
        times.append((time.perf_counter() - start) * 1000)
    return predictions, {
        "mean_ms": round(float(np.mean(times)), 2),
        "p95_ms": round(float(np.percentile(times, 95)), 2),
        "n": len(times),
    }


def run_tfidf(train_rows: list[dict], test_rows: list[dict], seed: int) -> dict:
    from sklearn.feature_extraction.text import TfidfVectorizer
    from sklearn.linear_model import LogisticRegression
    from sklearn.pipeline import Pipeline

    def text(row: dict) -> str:
        return f"{row['claim']}\n{row['evidence']}"

    pipe = Pipeline(
        [
            ("tfidf", TfidfVectorizer(ngram_range=(1, 2), sublinear_tf=True)),
            ("clf", LogisticRegression(max_iter=2000, random_state=seed, C=4.0)),
        ]
    )
    pipe.fit([text(r) for r in train_rows], [r["label_id"] for r in train_rows])
    predictions, latency = measure(lambda row: pipe.predict([text(row)])[0], test_rows)
    y_true = [row["label_id"] for row in test_rows]
    return {
        "metrics": metric_block(y_true, predictions),
        "latency_ms": latency,
        "artifact_size_bytes": len(pickle.dumps(pipe)),
    }


def run_pretrained(base_model: str, test_rows: list[dict], seed: int, max_length: int) -> dict:
    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer, set_seed

    set_seed(seed)
    before = rss_mb()
    tokenizer = AutoTokenizer.from_pretrained(base_model)
    model = AutoModelForSequenceClassification.from_pretrained(
        base_model, num_labels=len(LABELS), ignore_mismatched_sizes=True
    )
    model.eval()
    after = rss_mb()

    def predict_one(row: dict) -> int:
        inputs = tokenizer(
            row["claim"], row["evidence"], return_tensors="pt", truncation=True, max_length=max_length
        )
        with torch.no_grad():
            logits = model(**inputs).logits
        return int(torch.argmax(logits, dim=-1).item())

    predictions, latency = measure(predict_one, test_rows)
    y_true = [row["label_id"] for row in test_rows]
    result = {
        "metrics": metric_block(y_true, predictions),
        "latency_ms": latency,
        "artifact_size_bytes": int(model.num_parameters() * 4),
        "artifact_size_note": "estimated fp32 parameter bytes; head is randomly initialised",
        "memory_delta_mb": None if before is None or after is None else round(after - before, 1),
    }
    del model
    gc.collect()
    return result


def run_finetuned(checkpoint: Path, test_rows: list[dict], max_length: int) -> dict:
    import numpy as np
    import torch
    from transformers import AutoModelForSequenceClassification, AutoTokenizer

    meta = load_metadata(checkpoint)
    class_bias = meta.get("class_bias")
    before = rss_mb()
    tokenizer = AutoTokenizer.from_pretrained(str(checkpoint))
    model = AutoModelForSequenceClassification.from_pretrained(str(checkpoint))
    model.eval()
    after = rss_mb()

    def predict_one(row: dict) -> int:
        inputs = tokenizer(
            row["claim"], row["evidence"], return_tensors="pt", truncation=True, max_length=max_length
        )
        with torch.no_grad():
            logits = model(**inputs).logits[0].tolist()
        return int(np.argmax(apply_class_bias(logits, class_bias)))

    predictions, latency = measure(predict_one, test_rows)
    y_true = [row["label_id"] for row in test_rows]
    result = {
        "metrics": metric_block(y_true, predictions),
        "latency_ms": latency,
        "artifact_size_bytes": dir_size(checkpoint),
        "memory_delta_mb": None if before is None or after is None else round(after - before, 1),
        "class_bias": class_bias,
    }
    del model
    gc.collect()
    return result


def run_onnx(onnx_dir: Path, test_rows: list[dict], max_length: int) -> dict:
    import numpy as np
    import onnxruntime as ort
    from tokenizers import Tokenizer

    meta = load_metadata(onnx_dir)
    class_bias = meta.get("class_bias")
    before = rss_mb()
    tokenizer = Tokenizer.from_file(str(onnx_dir / "tokenizer.json"))
    tokenizer.enable_truncation(max_length=max_length)
    session = ort.InferenceSession(
        str(onnx_dir / "model.onnx"), providers=["CPUExecutionProvider"]
    )
    input_names = {item.name for item in session.get_inputs()}
    after = rss_mb()

    def predict_one(row: dict) -> int:
        encoding = tokenizer.encode(row["claim"], row["evidence"])
        ids = encoding.ids
        feed = {
            "input_ids": [ids],
            "attention_mask": [[1] * len(ids)],
            "token_type_ids": [encoding.type_ids],
        }
        feed = {key: value for key, value in feed.items() if key in input_names}
        logits = session.run(None, feed)[0][0]
        return int(np.argmax(apply_class_bias(logits, class_bias)))

    predictions, latency = measure(predict_one, test_rows)
    y_true = [row["label_id"] for row in test_rows]
    result = {
        "metrics": metric_block(y_true, predictions),
        "latency_ms": latency,
        "artifact_size_bytes": dir_size(onnx_dir),
        "memory_delta_mb": None if before is None or after is None else round(after - before, 1),
        "class_bias": class_bias,
    }
    del session
    gc.collect()
    return result


def write_pending(out: Path, reason: str) -> None:
    payload = {
        "status": "pending",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "reason": reason,
        "models": {},
        "notes": [
            "No metrics are reported because the training artifacts do not exist yet.",
            "Run notebooks/jobyn_finetune_colab.ipynb, then copy the exported artifacts into backend/models/claim_classifier and re-run ml/evaluate.py.",
        ],
    }
    out.mkdir(parents=True, exist_ok=True)
    (out / "evaluation.json").write_text(json.dumps(payload, indent=2), encoding="utf-8")
    (out / "EVALUATION.md").write_text(
        "# Claim classifier evaluation\n\n"
        f"**Status: pending**\n\n{reason}\n\n"
        "No metrics are shown because none have been produced. Run the Colab notebook, "
        "add the exported ONNX artifacts to `backend/models/claim_classifier`, then run:\n\n"
        "```bash\npython ml/evaluate.py --data ml/data --checkpoint ml/results/checkpoints/finetuned --onnx backend/models/claim_classifier\n```\n",
        encoding="utf-8",
    )
    print(f"Evaluation pending: {reason}")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", default="ml/data")
    parser.add_argument("--checkpoint", default="ml/results/checkpoints/finetuned")
    parser.add_argument("--onnx", default="backend/models/claim_classifier")
    parser.add_argument("--out", default="ml/results")
    parser.add_argument("--base-model", default="cross-encoder/ms-marco-MiniLM-L-6-v2")
    parser.add_argument("--max-length", type=int, default=256)
    parser.add_argument("--seed", type=int, default=42)
    parser.add_argument(
        "--real-data",
        default="ml/real_eval",
        help="Optional directory with a consented real-world test.jsonl and dataset_card.json.",
    )
    args = parser.parse_args()

    data_dir = Path(args.data)
    checkpoint = Path(args.checkpoint)
    onnx_dir = Path(args.onnx)
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    if not (checkpoint / "config.json").exists() or not (onnx_dir / "model.onnx").exists():
        write_pending(
            out,
            "Fine-tuned checkpoint or ONNX artifacts are missing. Training has not been executed yet.",
        )
        return

    train_rows = load_jsonl(data_dir / "train.jsonl")
    test_rows = load_jsonl(data_dir / "test.jsonl")
    card_path = data_dir / "dataset_card.json"
    card = json.loads(card_path.read_text(encoding="utf-8")) if card_path.exists() else {}

    peak_start = rss_mb()
    results = {
        "status": "complete",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            "test_examples": len(test_rows),
            "train_examples": len(train_rows),
            "labels": LABELS,
            "card": card,
        },
        "models": {},
        "notes": [
            "All metrics are computed by this script on the synthetic test split.",
            "The pretrained baseline uses a randomly initialised 4-class head; near-chance results are expected.",
            "Latency is per-example CPU inference including tokenisation where applicable.",
            "Memory deltas are approximate RSS changes measured on this machine, not the Render server.",
            "The synthetic dataset does not establish real-world hiring or proficiency validity.",
        ],
    }

    results["models"]["tfidf_logreg"] = run_tfidf(train_rows, test_rows, args.seed)
    results["models"]["pretrained_transformer"] = run_pretrained(
        args.base_model, test_rows, args.seed, args.max_length
    )
    results["models"]["finetuned_transformer"] = run_finetuned(checkpoint, test_rows, args.max_length)
    results["models"]["quantized_onnx"] = run_onnx(onnx_dir, test_rows, args.max_length)
    results["peak_rss_mb"] = rss_mb()
    results["peak_rss_delta_mb"] = (
        None if peak_start is None or results["peak_rss_mb"] is None else round(results["peak_rss_mb"] - peak_start, 1)
    )

    # Real-world rows live outside the synthetic split and are reported
    # separately. No synthetic and real metrics are ever merged.
    real_dir = Path(args.real_data)
    real_results = None
    if (real_dir / "test.jsonl").exists():
        real_rows = load_jsonl(real_dir / "test.jsonl")
        real_card_path = real_dir / "dataset_card.json"
        real_card = (
            json.loads(real_card_path.read_text(encoding="utf-8"))
            if real_card_path.exists()
            else {}
        )
        real_results = {
            "status": "complete",
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "dataset": {
                "test_examples": len(real_rows),
                "labels": LABELS,
                "card": real_card,
            },
            "models": {
                "finetuned_transformer": run_finetuned(checkpoint, real_rows, args.max_length),
                "quantized_onnx": run_onnx(onnx_dir, real_rows, args.max_length),
            },
            "notes": [
                "These rows are consented real-world examples, evaluated separately from the synthetic split.",
                "Real and synthetic results are never merged or averaged together.",
                "Small real sets produce wide confidence intervals; interpret per-class metrics cautiously.",
            ],
        }
        (out / "real_evaluation.json").write_text(
            json.dumps(real_results, indent=2), encoding="utf-8"
        )
        results["real_evaluation"] = {
            "status": "complete",
            "path": str(out / "real_evaluation.json"),
            "test_examples": len(real_rows),
        }
    else:
        results["real_evaluation"] = {
            "status": "pending",
            "reason": "No consented real-world rows found at ml/real_eval/test.jsonl.",
        }

    try:
        import mlflow

        mlflow.set_tracking_uri(Path("mlruns").resolve().as_uri())
        mlflow.set_experiment("jobyn-claim-classifier")
        with mlflow.start_run(run_name="evaluation"):
            for name, payload in results["models"].items():
                for key, value in payload["metrics"].items():
                    if isinstance(value, (int, float)):
                        mlflow.log_metric(f"{name}.{key}", float(value))
                mlflow.log_metric(f"{name}.latency_mean_ms", payload["latency_ms"]["mean_ms"])
                mlflow.log_metric(f"{name}.artifact_size_bytes", payload["artifact_size_bytes"])
    except Exception as exc:  # pragma: no cover - optional tracking
        results["mlflow_note"] = f"MLflow logging skipped: {exc}"

    (out / "evaluation.json").write_text(json.dumps(results, indent=2), encoding="utf-8")

    lines = [
        "# Claim classifier evaluation",
        "",
        f"Generated: {results['generated_at']}",
        "",
        f"Test examples: {len(test_rows)} · Train examples: {len(train_rows)} · Labels: {', '.join(LABELS)}",
        "",
        "> These numbers are produced by `ml/evaluate.py` on the synthetic test split. "
        "They are not benchmark results on real candidates.",
        "",
        "## Summary",
        "",
        "| Model | Accuracy | Precision (macro) | Recall (macro) | Macro F1 | Mean latency | Artifact size |",
        "| --- | --- | --- | --- | --- | --- | --- |",
    ]
    for name, payload in results["models"].items():
        metrics = payload["metrics"]
        lines.append(
            f"| {name} | {metrics['accuracy']:.4f} | {metrics['precision_macro']:.4f} | "
            f"{metrics['recall_macro']:.4f} | {metrics['macro_f1']:.4f} | "
            f"{payload['latency_ms']['mean_ms']:.2f} ms | {payload['artifact_size_bytes']:,} B |"
        )

    for name in ("finetuned_transformer", "quantized_onnx"):
        payload = results["models"][name]
        lines += [
            "",
            f"## Per-class performance — {name}",
            "",
            "| Class | Precision | Recall | F1 | Support |",
            "| --- | --- | --- | --- | --- |",
        ]
        for label, values in payload["metrics"]["per_class"].items():
            lines.append(
                f"| {label} | {values['precision']:.4f} | {values['recall']:.4f} | "
                f"{values['f1']:.4f} | {values['support']} |"
            )
        lines += [
            "",
            f"Confusion matrix (rows = true, columns = predicted, order = {', '.join(LABELS)}):",
            "",
            "```",
            json.dumps(payload["metrics"]["confusion_matrix"]),
            "```",
        ]

    lines += ["", "## Notes", ""] + [f"- {note}" for note in results["notes"]]
    lines += ["", f"Peak RSS during evaluation: {results['peak_rss_mb']} MB"]
    (out / "EVALUATION.md").write_text("\n".join(lines) + "\n", encoding="utf-8")
    print(json.dumps({name: payload["metrics"] for name, payload in results["models"].items()}, indent=2))
    print(f"Wrote {out / 'evaluation.json'} and {out / 'EVALUATION.md'}")


if __name__ == "__main__":
    main()
