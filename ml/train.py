"""Lightweight fine-tuning for the claim-to-evidence classifier.

Default model: cross-encoder/ms-marco-MiniLM-L-6-v2 (~22M parameters). It is a
compact cross-encoder designed for claim/evidence style pair classification.

Why not LoRA: the model is already tiny, training runs for three epochs on a
few hundred examples, and full fine-tuning keeps the ONNX export path simple.
LoRA would add merge/export complexity without a meaningful accuracy benefit at
this scale. See ml/README.md.
"""

from __future__ import annotations

import argparse
import contextlib
import json
import os
from pathlib import Path

os.environ.setdefault("TOKENIZERS_PARALLELISM", "false")

try:
    import mlflow
except ImportError:  # Local training does not require the tracking dependency.
    mlflow = None

import numpy as np
import torch
from datasets import Dataset
from sklearn.metrics import accuracy_score, precision_recall_fscore_support
from transformers import (
    AutoModelForSequenceClassification,
    AutoTokenizer,
    DataCollatorWithPadding,
    Trainer,
    TrainingArguments,
    set_seed,
)

LABELS = ["supported", "partial", "insufficient", "contradicted"]


def load_jsonl(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as handle:
        return [json.loads(line) for line in handle if line.strip()]


def compute_metrics(eval_pred) -> dict:
    logits, labels = eval_pred
    predictions = np.argmax(logits, axis=-1)
    precision, recall, macro_f1, _ = precision_recall_fscore_support(
        labels, predictions, average="macro", zero_division=0
    )
    _, _, weighted_f1, _ = precision_recall_fscore_support(
        labels, predictions, average="weighted", zero_division=0
    )
    return {
        "accuracy": float(accuracy_score(labels, predictions)),
        "precision_macro": float(precision),
        "recall_macro": float(recall),
        "macro_f1": float(macro_f1),
        "weighted_f1": float(weighted_f1),
    }


def fit_temperature(logits: np.ndarray, labels: np.ndarray) -> float:
    """Grid-search a single temperature that minimises validation NLL."""
    logits = np.asarray(logits, dtype=np.float64)
    labels = np.asarray(labels)
    best_temperature, best_nll = 1.0, float("inf")
    for temperature in np.linspace(0.5, 3.0, 26):
        scaled = logits / temperature
        scaled -= scaled.max(axis=1, keepdims=True)
        probabilities = np.exp(scaled)
        probabilities /= probabilities.sum(axis=1, keepdims=True)
        nll = -np.log(np.clip(probabilities[np.arange(len(labels)), labels], 1e-12, 1.0)).mean()
        if nll < best_nll:
            best_temperature, best_nll = float(temperature), float(nll)
    return best_temperature


def _macro_f1(labels: np.ndarray, predictions: np.ndarray) -> float:
    _, _, macro_f1, _ = precision_recall_fscore_support(
        labels, predictions, average="macro", zero_division=0
    )
    return float(macro_f1)


def fit_class_bias(
    logits: np.ndarray,
    labels: np.ndarray,
    num_labels: int = 4,
    low: float = -1.5,
    high: float = 1.5,
    step: float = 0.25,
    rounds: int = 6,
) -> tuple[list[float], float]:
    """Greedy per-class additive logit bias to improve validation macro F1.

    Some classes (notably ``insufficient``) are systematically under-predicted
    because neighbouring classes absorb their examples. Adding a learned offset
    per class before the argmax is a cheap post-hoc correction that needs no
    retraining and survives ONNX export: the offsets live in ``metadata.json``
    and are applied by the backend. Biases are only kept when they improve on
    the unbiased validation macro F1.
    """
    logits = np.asarray(logits, dtype=np.float64)
    labels = np.asarray(labels)
    biases = np.zeros(num_labels, dtype=np.float64)
    unbiased = _macro_f1(labels, np.argmax(logits, axis=1))
    best = unbiased
    grid = np.arange(low, high + 1e-9, step)
    for _ in range(rounds):
        improved = False
        for cls in range(num_labels):
            current = biases[cls]
            for candidate in grid:
                if candidate == current:
                    continue
                trial = biases.copy()
                trial[cls] = candidate
                score = _macro_f1(labels, np.argmax(logits + trial, axis=1))
                if score > best + 1e-9:
                    best, biases, improved = score, trial, True
        if not improved:
            break
    if best <= unbiased + 1e-6:
        return [0.0] * num_labels, round(unbiased, 4)
    return [round(float(x), 4) for x in biases], round(float(best), 4)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", default="ml/data")
    parser.add_argument("--output", default="ml/results/checkpoints/finetuned")
    parser.add_argument("--base-model", default="cross-encoder/ms-marco-MiniLM-L-6-v2")
    parser.add_argument("--epochs", type=float, default=30.0)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--learning-rate", type=float, default=5e-5)
    parser.add_argument("--max-length", type=int, default=256)
    parser.add_argument("--seed", type=int, default=42)
    args = parser.parse_args()

    set_seed(args.seed)
    data_dir = Path(args.data)
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)

    train_rows = load_jsonl(data_dir / "train.jsonl")
    val_rows = load_jsonl(data_dir / "validation.jsonl")
    train_ds = Dataset.from_list(train_rows)
    val_ds = Dataset.from_list(val_rows)

    tokenizer = AutoTokenizer.from_pretrained(args.base_model)
    model = AutoModelForSequenceClassification.from_pretrained(
        args.base_model, num_labels=len(LABELS), ignore_mismatched_sizes=True
    )
    model.config.id2label = {index: label for index, label in enumerate(LABELS)}
    model.config.label2id = {label: index for index, label in enumerate(LABELS)}

    def tokenize(batch):
        encoded = tokenizer(
            batch["claim"],
            batch["evidence"],
            truncation=True,
            max_length=args.max_length,
        )
        encoded["labels"] = batch["label_id"]
        return encoded

    train_ds = train_ds.map(tokenize, batched=True, remove_columns=train_ds.column_names)
    val_ds = val_ds.map(tokenize, batched=True, remove_columns=val_ds.column_names)

    training_args = TrainingArguments(
        output_dir=str(output),
        num_train_epochs=args.epochs,
        per_device_train_batch_size=args.batch_size,
        per_device_eval_batch_size=32,
        learning_rate=args.learning_rate,
        weight_decay=0.01,
        logging_steps=10,
        eval_strategy="epoch",
        save_strategy="epoch",
        save_total_limit=2,
        load_best_model_at_end=True,
        metric_for_best_model="macro_f1",
        greater_is_better=True,
        report_to=[],
        seed=args.seed,
        fp16=torch.cuda.is_available(),
        dataloader_pin_memory=False,
    )

    trainer = Trainer(
        model=model,
        args=training_args,
        train_dataset=train_ds,
        eval_dataset=val_ds,
        data_collator=DataCollatorWithPadding(tokenizer),
        compute_metrics=compute_metrics,
    )

    tracking = Path("mlruns").resolve()
    run_context = contextlib.nullcontext()
    if mlflow is not None:
        mlflow.set_tracking_uri(tracking.as_uri())
        mlflow.set_experiment("jobyn-claim-classifier")
        run_context = mlflow.start_run(run_name="minilm-cross-encoder")

    with run_context:
        if mlflow is not None:
            mlflow.log_params(
                {
                    "base_model": args.base_model,
                    "epochs": args.epochs,
                    "batch_size": args.batch_size,
                    "learning_rate": args.learning_rate,
                    "max_length": args.max_length,
                    "train_examples": len(train_rows),
                    "val_examples": len(val_rows),
                    "seed": args.seed,
                }
            )
        trainer.train()
        metrics = trainer.evaluate()
        val_output = trainer.predict(val_ds)
        temperature = fit_temperature(val_output.predictions, val_output.label_ids)
        class_bias, biased_val_macro_f1 = fit_class_bias(
            val_output.predictions, val_output.label_ids, len(LABELS)
        )
        if mlflow is not None:
            mlflow.log_metrics(
                {key: float(value) for key, value in metrics.items() if isinstance(value, (int, float))}
            )
            mlflow.log_metric("temperature", temperature)
            mlflow.log_metric("val_macro_f1_with_class_bias", biased_val_macro_f1)
            for index, value in enumerate(class_bias):
                mlflow.log_metric(f"class_bias.{LABELS[index]}", value)
        trainer.save_model(str(output))
        tokenizer.save_pretrained(str(output))
        (output / "labels.json").write_text(json.dumps(LABELS), encoding="utf-8")
        metadata = {
            "version": "minilm-cross-encoder-finetuned-v2",
            "base_model": args.base_model,
            "precision": "fp32",
            "temperature": temperature,
            "class_bias": class_bias,
            "validation_macro_f1_with_bias": biased_val_macro_f1,
            "labels": LABELS,
            "epochs": args.epochs,
            "seed": args.seed,
        }
        (output / "metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")
        if mlflow is not None:
            mlflow.log_dict(metadata, "metadata.json")
        print(json.dumps(metrics, indent=2))
        print(f"Temperature: {temperature} | class bias: {class_bias} | biased val macro F1: {biased_val_macro_f1}")

    print(f"Saved fine-tuned model to {output}")


if __name__ == "__main__":
    main()
