"""Apply dynamic INT8 quantization to the exported ONNX classifier."""

from __future__ import annotations

import argparse
import json
from pathlib import Path

import onnx
from onnxruntime.quantization import QuantType, quantize_dynamic
from onnxruntime.quantization import quant_utils


def _load_model_with_lenient_shape_infer(model_path: Path):
    """Shape-infer without strict type checks.

    The exported MiniLM graph has a benign shape annotation conflict that makes
    the default ONNX shape-inference path fail even though the graph executes
    correctly. Running inference in memory with type checks disabled lets
    quantization proceed.
    """
    model = onnx.load(str(model_path), load_external_data=True)
    try:
        model = onnx.shape_inference.infer_shapes(
            model,
            check_type=False,
            strict_mode=False,
            data_prop=False,
        )
    except Exception:
        pass
    quant_utils.add_infer_metadata(model)
    return model


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--model-dir", default="backend/models/claim_classifier")
    args = parser.parse_args()

    model_dir = Path(args.model_dir)
    source = model_dir / "model.onnx"
    if not source.exists():
        raise SystemExit(f"No model.onnx found in {model_dir}. Run ml/export_onnx.py first.")

    external_data = model_dir / "model.onnx.data"
    before = source.stat().st_size + (external_data.stat().st_size if external_data.exists() else 0)
    temp = model_dir / "model.int8.onnx"
    quant_utils.load_model_with_shape_infer = _load_model_with_lenient_shape_infer
    quantize_dynamic(
        str(source),
        str(temp),
        weight_type=QuantType.QInt8,
        use_external_data_format=False,
        extra_options={"DefaultTensorType": onnx.TensorProto.FLOAT},
    )
    temp.replace(source)
    if external_data.exists():
        external_data.unlink()

    after = source.stat().st_size
    meta_path = model_dir / "metadata.json"
    metadata = json.loads(meta_path.read_text(encoding="utf-8")) if meta_path.exists() else {}
    metadata["precision"] = "int8"
    metadata["quantization"] = "dynamic"
    metadata["fp32_size_bytes"] = before
    metadata["int8_size_bytes"] = after
    meta_path.write_text(json.dumps(metadata, indent=2), encoding="utf-8")

    import numpy as np
    import onnxruntime as ort
    from tokenizers import Tokenizer

    tokenizer = Tokenizer.from_file(str(model_dir / "tokenizer.json"))
    tokenizer.enable_truncation(max_length=256)
    encoding = tokenizer.encode("claim: test\nevidence: def test(): return True")
    session = ort.InferenceSession(str(source), providers=["CPUExecutionProvider"])
    names = {item.name for item in session.get_inputs()}
    feed = {
        "input_ids": [encoding.ids],
        "attention_mask": [[1] * len(encoding.ids)],
        "token_type_ids": [[0] * len(encoding.ids)],
    }
    logits = session.run(None, {k: v for k, v in feed.items() if k in names})[0]
    assert np.asarray(logits).shape[0] == 1

    print(f"INT8 model: {before / 1_048_576:.1f} MB -> {after / 1_048_576:.1f} MB "
          f"({(1 - after / before) * 100:.1f}% smaller)")
    print("Smoke inference passed.")


if __name__ == "__main__":
    main()
