from pathlib import Path

import fitz
import pytest

from app.errors import ResumeParseError
from app.services.resume import detect_sections, extract_claims, extract_text_from_bytes

SAMPLE = (Path(__file__).resolve().parents[1] / "app" / "fixtures" / "sample_resume.txt").read_text(encoding="utf-8")


def test_extract_text_from_txt():
    text = extract_text_from_bytes(SAMPLE.encode("utf-8"), "resume.txt")
    assert "multi-provider LLM failover" in text


def test_extract_text_from_pdf():
    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), SAMPLE[:900])
    pdf_bytes = doc.tobytes()
    doc.close()
    text = extract_text_from_bytes(pdf_bytes, "resume.pdf")
    assert "multi-provider" in text or "retrieval" in text


def test_rejects_unsupported_type():
    with pytest.raises(ResumeParseError):
        extract_text_from_bytes(b"hello world", "resume.docx")


def test_rejects_empty_file():
    with pytest.raises(ResumeParseError):
        extract_text_from_bytes(b"", "resume.txt")


def test_detects_sections():
    sections = detect_sections(SAMPLE)
    assert "summary" in sections
    assert "projects" in sections
    assert "skills" in sections


def test_claims_start_with_verbs_and_are_deduplicated():
    claims = extract_claims(SAMPLE)
    assert len(claims) >= 4
    assert len(claims) == len(set(claims))
    assert all(claim[0].isupper() for claim in claims)
    assert not any("ALEX RIVERA" in claim for claim in claims)
