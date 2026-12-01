# Claim classifier evaluation

Generated: 2026-11-30T20:56:34.380171+00:00

Test examples: 16 · Train examples: 64 · Labels: supported, partial, insufficient, contradicted

> These numbers are produced by `ml/evaluate.py` on the synthetic test split. They are not benchmark results on real candidates.

## Summary

| Model | Accuracy | Precision (macro) | Recall (macro) | Macro F1 | Mean latency | Artifact size |
| --- | --- | --- | --- | --- | --- | --- |
| tfidf_logreg | 0.5000 | 0.2500 | 0.5000 | 0.3333 | 0.52 ms | 35,850 B |
| pretrained_transformer | 0.2500 | 0.1250 | 0.2500 | 0.1667 | 31.58 ms | 90,859,024 B |
| finetuned_transformer | 0.7500 | 0.6250 | 0.7500 | 0.6667 | 27.76 ms | 91,823,294 B |
| quantized_onnx | 0.7500 | 0.6250 | 0.7500 | 0.6667 | 8.32 ms | 23,740,889 B |

## Per-class performance — finetuned_transformer

| Class | Precision | Recall | F1 | Support |
| --- | --- | --- | --- | --- |
| supported | 1.0000 | 1.0000 | 1.0000 | 4 |
| partial | 0.5000 | 1.0000 | 0.6667 | 4 |
| insufficient | 0.0000 | 0.0000 | 0.0000 | 4 |
| contradicted | 1.0000 | 1.0000 | 1.0000 | 4 |

Confusion matrix (rows = true, columns = predicted, order = supported, partial, insufficient, contradicted):

```
[[4, 0, 0, 0], [0, 4, 0, 0], [0, 4, 0, 0], [0, 0, 0, 4]]
```

## Per-class performance — quantized_onnx

| Class | Precision | Recall | F1 | Support |
| --- | --- | --- | --- | --- |
| supported | 1.0000 | 1.0000 | 1.0000 | 4 |
| partial | 0.5000 | 1.0000 | 0.6667 | 4 |
| insufficient | 0.0000 | 0.0000 | 0.0000 | 4 |
| contradicted | 1.0000 | 1.0000 | 1.0000 | 4 |

Confusion matrix (rows = true, columns = predicted, order = supported, partial, insufficient, contradicted):

```
[[4, 0, 0, 0], [0, 4, 0, 0], [0, 4, 0, 0], [0, 0, 0, 4]]
```

## Notes

- All metrics are computed by this script on the synthetic test split.
- The pretrained baseline uses a randomly initialised 4-class head; near-chance results are expected.
- Latency is per-example CPU inference including tokenisation where applicable.
- Memory deltas are approximate RSS changes measured on this machine, not the Render server.
- The synthetic dataset does not establish real-world hiring or proficiency validity.

Peak RSS during evaluation: 438.8 MB
