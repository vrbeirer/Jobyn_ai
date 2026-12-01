"""Export the fine-tuned checkpoint to ONNX (fp32) for the production backend."""

from __future__ import annotations

import argparse
import json
import shutil
from pathlib import Path

import torch
from transformers import AutoModelForSequenceClassification, AutoTokenizer

LABELS = ["supported", "partial", "insufficient", "contradicted"]


class Wrapper(torch.nn.Module):
    def __init__(self, model):
        super().__init__()
        self.model = model

    def forward(self, input_ids, attention_mask, token_type_ids):
        return self.model(
            input_ids=input_ids,
            attention_mask=attention_mask,
            token_type_ids=token_type_ids,
        ).logits


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--checkpoint", default="ml/results/checkpoints/finetuned")
    parser.add_argument("--output", default="backend/models/claim_classifier")
    parser.add_argument("--max-length", type=int, default=128)
    args = parser.parse_args()

    checkpoint = Path(args.checkpoint)
    output = Path(args.output)
    output.mkdir(parents=True, exist_ok=True)

    tokenizer = AutoTokenizer.from_pretrained(str(checkpoint), use_fast=True)
    model = AutoModelForSequenceClassification.from_pretrained(str(checkpoint))
    model.eval()

    tokenizer.save_pretrained(str(output))
    if not (output / "tokenizer.json").exists():
        raise SystemExit("Fast tokenizer did not produce tokenizer.json; cannot export for the backend.")

    labels_path = checkpoint / "labels.json"
    if labels_path.exists():
        shutil.copy(labels_path, output / "labels.json")
    else:
        (output / "labels.json").write_text(json.dumps(LABELS), encoding="utf-8")

    metadata = {}
    meta_path = checkpoint / "metadata.json"
    if meta_path.exists():
        metadata = json.loads(meta_path.read_text(encoding="utf-8"))
    metadata.update({"precision": "fp32", "labels": LABELS, "onnx_opset": 17})
    (output / "metadata.json").write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    dummy = tokenizer(
        "Implemented a retrieval pipeline.",
        "def retrieve(query):\n    return index.search(query)",
        return_tensors="pt",
        padding="max_length",
        truncation=True,
        max_length=args.max_length,
    )
    input_ids = dummy["input_ids"]
    attention_mask = dummy["attention_mask"]
    token_type_ids = dummy["token_type_ids"]
    onnx_path = output / "model.onnx"

    with torch.no_grad():
        export_kwargs = {
            "input_names": ["input_ids", "attention_mask", "token_type_ids"],
            "output_names": ["logits"],
            "dynamic_axes": {
                "input_ids": {0: "batch", 1: "sequence"},
                "attention_mask": {0: "batch", 1: "sequence"},
                "token_type_ids": {0: "batch", 1: "sequence"},
                "logits": {0: "batch"},
            },
            "opset_version": 17,
            "do_constant_folding": True,
            "export_params": True,
        }
        try:
            torch.onnx.export(
                Wrapper(model),
                (input_ids, attention_mask, token_type_ids),
                str(onnx_path),
                dynamo=False,
                **export_kwargs,
            )
        except TypeError:
            # Older PyTorch releases do not expose the dynamo flag.
            torch.onnx.export(
                Wrapper(model),
                (input_ids, attention_mask, token_type_ids),
                str(onnx_path),
                **export_kwargs,
            )

    if not onnx_path.exists():
        raise SystemExit("ONNX export did not produce model.onnx")
    print(f"Exported fp32 ONNX to {onnx_path} ({onnx_path.stat().st_size / 1_048_576:.1f} MB)")


if __name__ == "__main__":
    main()
