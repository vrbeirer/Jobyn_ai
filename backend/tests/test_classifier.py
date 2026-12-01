import pytest

from app.schemas import ClaimLabel
from app.services.classifier import ClaimClassifier, Prediction
from app.services.llm import LLMClient
from app.services.pipeline import sample_analysis


@pytest.mark.asyncio
async def test_sample_covers_all_four_labels():
    result = await sample_analysis()
    labels = {claim.classification for claim in result.claims}
    assert labels == {
        ClaimLabel.supported,
        ClaimLabel.partial,
        ClaimLabel.insufficient,
        ClaimLabel.contradicted,
    }
    assert result.is_sample is True


@pytest.mark.asyncio
async def test_claims_include_evidence_and_explanations():
    result = await sample_analysis()
    for claim in result.claims:
        assert claim.explanation
        assert claim.limitations
        if claim.classification is not ClaimLabel.insufficient:
            assert claim.evidence
            assert claim.file_path


def test_no_evidence_is_insufficient_not_contradicted():
    classifier = ClaimClassifier()
    prediction = classifier.predict("Implemented a Kubernetes operator.", [])
    assert isinstance(prediction, Prediction)
    assert prediction.label is ClaimLabel.insufficient
    assert "not evidence" in prediction.rationale.lower() or "not establish" in prediction.rationale.lower()


def test_llm_disabled_returns_empty():
    client = LLMClient()
    assert client.enabled is False
    assert client._parse("not json") == {}
    assert client._parse('{"explanations":[{"id":0,"explanation":"ok"}]}') == {0: "ok"}


@pytest.mark.asyncio
async def test_llm_cannot_override_classifier_labels(monkeypatch):
    from app.services import pipeline
    from app.services.llm import llm_client

    monkeypatch.setattr(type(llm_client), "enabled", property(lambda self: True))

    async def fake_explanations(items):
        return {item["id"]: "LLM-written explanation." for item in items}

    monkeypatch.setattr(llm_client, "explain_claims", fake_explanations)

    baseline = await pipeline._run(
        (pipeline.SAMPLE_RESUME).read_text(encoding="utf-8"),
        "resume.txt",
        [pipeline._load_demo_repo()],
        [],
        use_llm=False,
        is_sample=False,
    )
    with_llm = await pipeline._run(
        (pipeline.SAMPLE_RESUME).read_text(encoding="utf-8"),
        "resume.txt",
        [pipeline._load_demo_repo()],
        [],
        use_llm=True,
        is_sample=False,
    )

    assert [c.classification for c in baseline.claims] == [c.classification for c in with_llm.claims]
    assert [c.confidence for c in baseline.claims] == [c.confidence for c in with_llm.claims]
    assert all(c.explanation == "LLM-written explanation." for c in with_llm.claims)
