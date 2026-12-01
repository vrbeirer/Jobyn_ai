from app.schemas import EvidenceLevel
from app.services.evidence import chunk_files, detect_patterns
from app.services.github import RepoFile
from app.services.pipeline import _load_demo_repo
from app.services.retrieval import TfidfIndex
from app.services.skills import analyse_skills, parse_dependencies


def _demo():
    bundle = _load_demo_repo()
    return bundle.files


def test_detects_failover_and_rag_patterns():
    files = _demo()
    patterns = detect_patterns(files)
    names = {p.name for p in patterns}
    assert "llm_failover" in names
    assert "rag_pipeline" in names
    assert "vector_search" in names


def test_dependency_parse_reads_requirements():
    deps = parse_dependencies(_demo())
    assert "langchain" in deps
    assert "faiss-cpu" in deps


def test_skills_distinguish_claimed_from_demonstrated():
    files = _demo()
    patterns = detect_patterns(files)
    resume = "Implemented multi-provider LLM failover with Groq and Gemini. Built a RAG pipeline with embeddings."
    skills = {s.name: s for s in analyse_skills(resume, files, patterns)}
    assert skills["LLM Integration"].demonstrated is True
    assert skills["RAG"].demonstrated is True
    assert skills["Embeddings"].evidence_level is EvidenceLevel.implemented


def test_langchain_dependency_alone_does_not_prove_rag():
    files = [f for f in _demo() if f.kind == "dependency"]
    patterns = detect_patterns(files)
    skills = {s.name: s for s in analyse_skills("Used LangChain and RAG.", files, patterns)}
    assert skills["RAG"].demonstrated is False
    assert skills["RAG"].evidence_level is EvidenceLevel.declared
    assert skills["LangChain"].demonstrated is False


def test_readme_and_dependency_mentions_are_not_implementation_patterns():
    files = [
        RepoFile(
            repo="demo",
            path="README.md",
            kind="readme",
            content="Deployed on Kubernetes with PyTorch and a RAG pipeline.",
        ),
        RepoFile(
            repo="demo",
            path="requirements.txt",
            kind="dependency",
            content="kubernetes\ntorch\n",
        ),
    ]
    assert detect_patterns(files) == []
    skills = {s.name: s for s in analyse_skills("Kubernetes, PyTorch, RAG.", files, [])}
    assert skills["Kubernetes"].demonstrated is False
    assert skills["PyTorch"].demonstrated is False
    assert skills["RAG"].demonstrated is False


def test_retrieval_ranks_relevant_file_first():
    files = _demo()
    index = TfidfIndex.build(chunk_files(files))
    ranked = index.search("multi-provider LLM failover Groq Gemini retries", top_k=3)
    assert ranked
    assert ranked[0].chunk.path == "src/llm/router.py"
