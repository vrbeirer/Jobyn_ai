# ML pipeline

The classifier decides whether repository evidence supports a resume claim. It
is a compact cross-encoder, not a generative model.

```
resume claim ─┐
              ├─► tokenizer(claim, evidence) ─► MiniLM cross-encoder ─► 4 labels
evidence     ─┘
```

Labels (fixed order): `supported`, `partial`, `insufficient`, `contradicted`.

## Why this model

- `cross-encoder/ms-marco-MiniLM-L-6-v2` (~22M parameters) is designed for
  claim/passage relevance and is small enough for CPU inference on Render.
- It is fine-tuned for 30 epochs on a small synthetic dataset, keeping the best
  validation checkpoint by macro F1. No hyperparameter search, no training from
  scratch.
- LoRA/PEFT is intentionally not used. The model is already tiny, full
  fine-tuning is faster to run and simpler to export to ONNX, and LoRA would add
  adapter-merge steps without a meaningful benefit at this scale.

## Files

| File | Purpose |
| --- | --- |
| `prepare_dataset.py` | Builds grouped synthetic train/validation/test JSONL + dataset card. |
| `train.py` | Fine-tunes the cross-encoder, fits a temperature on validation NLL, logs to local MLflow. |
| `evaluate.py` | Compares TF-IDF baseline, pretrained transformer, fine-tuned transformer and INT8 ONNX. |
| `export_onnx.py` | Exports the fine-tuned checkpoint to fp32 ONNX. |
| `quantize.py` | Applies dynamic INT8 quantization and runs a smoke inference. |

## Run locally or in Colab

```bash
pip install -r ml/requirements-train.txt
python ml/prepare_dataset.py --out ml/data
python ml/train.py --data ml/data --output ml/results/checkpoints/finetuned --epochs 30 --learning-rate 5e-5
python ml/export_onnx.py --checkpoint ml/results/checkpoints/finetuned --output backend/models/claim_classifier
python ml/quantize.py --model-dir backend/models/claim_classifier
python ml/evaluate.py --data ml/data --checkpoint ml/results/checkpoints/finetuned --onnx backend/models/claim_classifier
```

Evaluation writes `ml/results/evaluation.json` and `ml/results/EVALUATION.md`.
If the artifacts are missing it writes an explicit `pending` result rather than
inventing metrics.

MLflow tracking is local only (`mlruns/`); no tracking server is required.

## Dataset

`prepare_dataset.py` contains 24 hand-written synthetic scenarios (six per
label) and generates four variants of each, grouped by scenario. Splits are made
by group so paraphrases of the same scenario cannot leak across train,
validation and test.

Important limitations, also written into `dataset_card.json`:

- All examples are synthetic and authored for this project; none are real people.
- English-only and Python/JavaScript-centric.
- Small scale; label boundaries are subjective.
- Metrics on this dataset do not establish real-world hiring or proficiency validity.
- No scraped personal data is used.

## Calibration

`train.py` fits a single temperature on the validation split by minimising NLL.
The value is stored in `metadata.json` and applied by the backend before softmax.
The heuristic fallback is explicitly marked uncalibrated in the API.

## Backend contract

The backend loads these files once at startup:

```
backend/models/claim_classifier/
  model.onnx
  tokenizer.json
  labels.json
  metadata.json
```

If they are absent, the API reports `classifier_training: "pending"` and uses a
transparent TF-IDF heuristic baseline. It never labels heuristic output as the
fine-tuned model.

---

[Pranav Patil’s portfolio](https://pranav4.me/)
