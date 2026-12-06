"""Claim-to-evidence classifier.

Primary path: INT8 ONNX sequence classifier produced by the Colab notebook.
Fallback path: a transparent TF-IDF + rule baseline so the product is fully
functional before training artifacts are added. The fallback is always labelled
as such in the API response; it is never presented as the fine-tuned model.
"""

from __future__ import annotations

import json
import logging
import math
from dataclasses import dataclass
from pathlib import Path

from ..config import settings
from ..schemas import ClaimLabel
from .retrieval import (
    ScoredChunk,
    contradiction_signal,
    implementation_signal,
    tokenize,
)

logger = logging.getLogger("jobyn.classifier")

LABEL_ORDER = [
    ClaimLabel.supported,
    ClaimLabel.partial,
    ClaimLabel.insufficient,
    ClaimLabel.contradicted,
]

ADVANCED_TERMS = (
    "rag", "retrieval-augmented", "retrieval augmented", "failover", "kubernetes",
    "k8s", "microservice", "vector search", "fine-tun", "distributed", "multi-provider",
    "orchestration", "autoscal",
)


@dataclass
class Prediction:
    label: ClaimLabel
    confidence: float
    method: str
    calibrated: bool
    rationale: str


class ClaimClassifier:
    def __init__(self) -> None:
        self.session = None
        self.tokenizer = None
        self.temperature = 1.0
        self.class_bias = [0.0] * len(LABEL_ORDER)
        self.labels = LABEL_ORDER
        self.version = "heuristic-tfidf-v1"
        self.precision = "n/a"
        self.available = False

    def load(self) -> None:
        model_dir = Path(settings.model_dir)
        onnx_path = model_dir / "model.onnx"
        tokenizer_path = model_dir / "tokenizer.json"
        if not (onnx_path.exists() and tokenizer_path.exists()):
            logger.info("No ONNX classifier artifacts at %s; using heuristic baseline.", model_dir)
            return
        try:
            import onnxruntime as ort
            from tokenizers import Tokenizer

            options = ort.SessionOptions()
            options.intra_op_num_threads = settings.classifier_threads
            options.inter_op_num_threads = 1
            options.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
            self.session = ort.InferenceSession(
                str(onnx_path), sess_options=options, providers=["CPUExecutionProvider"]
            )
            self.tokenizer = Tokenizer.from_file(str(tokenizer_path))
            self.tokenizer.enable_truncation(max_length=settings.classifier_max_length)
            self.tokenizer.enable_padding(length=None, pad_id=0, pad_token="[PAD]")

            labels_path = model_dir / "labels.json"
            if labels_path.exists():
                raw = json.loads(labels_path.read_text(encoding="utf-8"))
                mapping = [ClaimLabel(x) for x in raw]
                if len(mapping) == len(LABEL_ORDER):
                    self.labels = mapping
            meta_path = model_dir / "metadata.json"
            if meta_path.exists():
                meta = json.loads(meta_path.read_text(encoding="utf-8"))
                self.temperature = float(meta.get("temperature", 1.0)) or 1.0
                bias = meta.get("class_bias")
                if isinstance(bias, list) and len(bias) == len(self.labels):
                    self.class_bias = [float(value) for value in bias]
                self.version = str(meta.get("version", "minilm-onnx"))
                self.precision = str(meta.get("precision", "int8"))
            self.available = True
            logger.info("Loaded ONNX classifier %s (%s).", self.version, self.precision)
        except Exception as exc:  # pragma: no cover - environment dependent
            logger.warning("Could not load ONNX classifier: %s", exc)
            self.session = None
            self.tokenizer = None
            self.available = False

    @property
    def status(self) -> str:
        return "ready" if self.available else "pending"

    def predict(self, claim: str, ranked: list[ScoredChunk]) -> Prediction:
        if self.available and ranked:
            try:
                return self._predict_onnx(claim, ranked)
            except Exception as exc:  # pragma: no cover - runtime safety
                logger.warning("ONNX inference failed, using baseline: %s", exc)
        return self._predict_heuristic(claim, ranked)

    def _predict_onnx(self, claim: str, ranked: list[ScoredChunk]) -> Prediction:
        evidence = "\n".join(chunk.chunk.text[:900] for chunk in ranked[:2])
        encoding = self.tokenizer.encode(claim, evidence)
        input_ids = encoding.ids[: settings.classifier_max_length]
        mask = [1] * len(input_ids)
        type_ids = encoding.type_ids[: len(input_ids)]
        inputs = {
            "input_ids": [input_ids],
            "attention_mask": [mask],
            "token_type_ids": [type_ids],
        }
        available_inputs = {i.name for i in self.session.get_inputs()}
        feed = {k: v for k, v in inputs.items() if k in available_inputs}
        logits = self.session.run(None, feed)[0][0]
        scaled = [
            (float(x) + self.class_bias[i]) / max(self.temperature, 1e-6)
            for i, x in enumerate(logits)
        ]
        peak = max(scaled)
        exps = [math.exp(x - peak) for x in scaled]
        total = sum(exps) or 1.0
        probs = [x / total for x in exps]
        idx = max(range(len(probs)), key=lambda i: probs[i])
        confidence = round(min(0.99, max(0.01, probs[idx])), 3)
        return Prediction(
            label=self.labels[idx],
            confidence=confidence,
            method=f"{self.version}-{self.precision}",
            calibrated=True,
            rationale=self._evidence_rationale(self.labels[idx], ranked),
        )

    def _predict_heuristic(self, claim: str, ranked: list[ScoredChunk]) -> Prediction:
        if not ranked:
            return Prediction(
                label=ClaimLabel.insufficient,
                confidence=0.22,
                method=self.version,
                calibrated=False,
                rationale=(
                    "No repository excerpt matched this claim closely enough to assess it. "
                    "Absence of evidence is not evidence that the claim is false."
                ),
            )

        best = ranked[0].score
        top = ranked[:3]
        combined = " ".join(item.chunk.text for item in top)
        claim_tokens = set(tokenize(claim))
        evidence_tokens = set(tokenize(combined))
        coverage = len(claim_tokens & evidence_tokens) / max(1, len(claim_tokens))
        contradiction = any(contradiction_signal(item.chunk.text, claim) for item in top)
        implemented = implementation_signal(combined)
        source_evidence = any(item.chunk.kind == "source" for item in top)
        dependency_only = not source_evidence
        advanced = any(term in claim.lower() for term in ADVANCED_TERMS)

        if contradiction and coverage >= 0.3 and best >= 0.05:
            label = ClaimLabel.contradicted
            confidence = min(0.82, 0.45 + best * 0.6)
            rationale = (
                "The closest repository excerpt contains an explicit negation or stub "
                "marker near the claim's key terms, which conflicts with the claim."
            )
        elif best >= 0.23 and coverage >= 0.5 and implemented and source_evidence:
            label = ClaimLabel.supported
            confidence = min(0.9, 0.55 + best * 0.6 + coverage * 0.15)
            rationale = (
                "Source code with a concrete implementation pattern closely matches the "
                "claim's technologies and behaviour."
            )
        elif best >= 0.16 and coverage >= 0.28:
            label = ClaimLabel.partial
            confidence = min(0.75, 0.38 + best * 0.5 + coverage * 0.12)
            rationale = (
                "Some relevant evidence was found, but it does not fully cover the scope "
                "or behaviour described in the claim."
            )
        elif advanced and dependency_only:
            label = ClaimLabel.insufficient
            confidence = min(0.6, 0.3 + best * 0.4)
            rationale = (
                "The claim describes an advanced capability but the evidence is limited to "
                "dependency or documentation mentions, not an implementation."
            )
        elif best >= 0.1:
            label = ClaimLabel.partial if coverage >= 0.2 else ClaimLabel.insufficient
            confidence = min(0.55, 0.28 + best * 0.4)
            rationale = (
                "A weak topical match was found. This is not strong enough to verify the "
                "claim's specific implementation details."
            )
        else:
            label = ClaimLabel.insufficient
            confidence = max(0.12, min(0.4, 0.2 + best))
            rationale = (
                "The inspected repositories do not contain evidence that clearly addresses "
                "this claim. This does not establish that the claim is untrue."
            )

        return Prediction(
            label=label,
            confidence=round(confidence, 3),
            method=self.version,
            calibrated=False,
            rationale=rationale,
        )

    @staticmethod
    def _evidence_rationale(label: ClaimLabel, ranked: list[ScoredChunk]) -> str:
        best = ranked[0].chunk
        where = f"{best.repo}/{best.path}"
        if label is ClaimLabel.supported:
            return f"Repository evidence in {where} contains a concrete implementation matching the claim."
        if label is ClaimLabel.partial:
            return f"Evidence in {where} covers part of the claim but not its full scope."
        if label is ClaimLabel.contradicted:
            return f"Evidence in {where} conflicts with the claim (negation, stub or removed behaviour)."
        return f"The inspected evidence near {where} does not establish this claim either way."


classifier = ClaimClassifier()
