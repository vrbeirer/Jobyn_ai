# Claim classifier artifacts

Current status: the INT8 ONNX artifacts are installed locally and the API reports
`classifier_training: "ready"`. Synthetic test metrics are 0.75 accuracy and
0.6667 macro F1; `insufficient` recall is 0.0 (it collapses into `partial`). See
`ml/results/EVALUATION.md` for the full report.

The expected files are:

```
backend/models/claim_classifier/
  model.onnx            # INT8 quantized ONNX classifier
  tokenizer.json        # fast tokenizer saved by the notebook
  labels.json           # ["supported","partial","insufficient","contradicted"]
  metadata.json         # {"version": "...", "precision": "int8", "temperature": 1.5}
```

The backend loads these once at startup. If they are absent it uses the
transparent TF-IDF heuristic baseline and reports `classifier_training:
"pending"` in the API, so no result is ever misrepresented as model output.

Artifacts are intentionally not committed (see `.gitignore`). Add them through
your deployment provider's secret/file mechanism or a release asset.

---

[Pranav Patil’s portfolio](https://pranav4.me/)
