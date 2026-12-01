"""Skill DNA engine: merge resume claims with repository evidence.

Each skill is scored by *evidence level* rather than a made-up proficiency
score:

    implemented > used > documented > declared > inferred

A dependency declaration can never, on its own, establish expertise in an
advanced capability such as RAG or Kubernetes.
"""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field

from ..schemas import EvidenceLevel, EvidenceRef, SkillNode
from .evidence import PATTERN_BY_SKILL, PatternFinding, _snippet_around
from .github import RepoFile


@dataclass(frozen=True)
class SkillDef:
    name: str
    category: str
    aliases: tuple[str, ...]
    packages: tuple[str, ...] = ()
    advanced: bool = False


SKILL_DEFS: tuple[SkillDef, ...] = (
    SkillDef("Python", "Language", ("python",)),
    SkillDef("TypeScript", "Language", ("typescript",), ("typescript",)),
    SkillDef("JavaScript", "Language", ("javascript",), ("",)),
    SkillDef("Go", "Language", ("golang", "go lang")),
    SkillDef("Rust", "Language", ("rust",), ("",)),
    SkillDef("Java", "Language", ("java",)),
    SkillDef("C++", "Language", ("c++",)),
    SkillDef("C#", "Language", ("c#",)),
    SkillDef("PHP", "Language", ("php",)),
    SkillDef("Ruby", "Language", ("ruby",)),
    SkillDef("SQL", "Data", ("sql",)),
    SkillDef("React", "Frontend", ("react", "react.js"), ("react", "react-dom")),
    SkillDef("Next.js", "Frontend", ("next.js", "nextjs"), ("next",)),
    SkillDef("Vue", "Frontend", ("vue", "vue.js"), ("vue",)),
    SkillDef("Svelte", "Frontend", ("svelte",), ("svelte",)),
    SkillDef("Tailwind CSS", "Frontend", ("tailwind",), ("tailwindcss",)),
    SkillDef("HTML/CSS", "Frontend", ("html", "css")),
    SkillDef("FastAPI", "Backend", ("fastapi",), ("fastapi",)),
    SkillDef("Flask", "Backend", ("flask",), ("flask",)),
    SkillDef("Django", "Backend", ("django",), ("django",)),
    SkillDef("Node.js", "Backend", ("node.js", "nodejs"), ("",)),
    SkillDef("Express", "Backend", ("express.js", "expressjs", "express"), ("express",)),
    SkillDef("REST APIs", "Backend", ("rest api", "restful", "rest endpoint")),
    SkillDef("GraphQL", "Backend", ("graphql",), ("graphql", "graphene", "strawberry-graphql", "@apollo/server")),
    SkillDef("gRPC", "Backend", ("grpc",), ("grpcio", "@grpc/grpc-js")),
    SkillDef("PostgreSQL", "Data", ("postgres", "postgresql"), ("psycopg2", "psycopg2-binary", "asyncpg", "pg")),
    SkillDef("MySQL", "Data", ("mysql",), ("mysql", "mysql2", "mysqlclient")),
    SkillDef("MongoDB", "Data", ("mongodb", "mongo"), ("pymongo", "mongoose", "mongodb")),
    SkillDef("Redis", "Data", ("redis",), ("redis", "ioredis")),
    SkillDef("SQLAlchemy", "Data", ("sqlalchemy",), ("sqlalchemy",)),
    SkillDef("Prisma", "Data", ("prisma",), ("prisma", "@prisma/client")),
    SkillDef("PyTorch", "AI/ML", ("pytorch", "torch"), ("torch", "pytorch")),
    SkillDef("TensorFlow", "AI/ML", ("tensorflow",), ("tensorflow",)),
    SkillDef("Hugging Face Transformers", "AI/ML", ("hugging face", "huggingface", "transformers"), ("transformers",)),
    SkillDef("scikit-learn", "AI/ML", ("scikit-learn", "sklearn"), ("scikit-learn","sklearn")),
    SkillDef("LangChain", "AI/ML", ("langchain",), ("langchain", "langchain-core", "langchain-community")),
    SkillDef("LlamaIndex", "AI/ML", ("llamaindex", "llama-index"), ("llama-index", "llamaindex")),
    SkillDef("LLM Integration", "AI/ML", ("llm", "large language model", "openai", "anthropic", "gemini", "groq", "ollama"), ("openai", "anthropic", "groq", "google-generativeai", "@google/generative-ai", "ollama"), advanced=True),
    SkillDef("RAG", "AI/ML", ("rag", "retrieval-augmented", "retrieval augmented"), (), advanced=True),
    SkillDef("Embeddings", "AI/ML", ("embedding", "sentence-transformer", "sentence transformer"), ("sentence-transformers",), advanced=True),
    SkillDef("Vector Search", "AI/ML", ("vector search", "vector database", "faiss", "similarity search"), ("faiss-cpu", "faiss", "chromadb", "pinecone-client"), advanced=True),
    SkillDef("Docker", "Infrastructure", ("docker",), ("",)),
    SkillDef("Kubernetes", "Infrastructure", ("kubernetes", "k8s"), ("kubernetes", "k8s"), advanced=True),
    SkillDef("AWS", "Infrastructure", ("aws", "amazon web services", "aws lambda", "s3 bucket", "ec2"), ("boto3", "aws-sdk")),
    SkillDef("GCP", "Infrastructure", ("gcp", "google cloud"), ("google-cloud-storage",)),
    SkillDef("Azure", "Infrastructure", ("azure",), ("azure-storage-blob",)),
    SkillDef("Terraform", "Infrastructure", ("terraform",), ()),
    SkillDef("GitHub Actions", "Infrastructure", ("github actions", "github workflows")),
    SkillDef("Linux", "Infrastructure", ("linux", "ubuntu", "bash")),
    SkillDef("Vercel", "Infrastructure", ("vercel",), ("vercel",)),
    SkillDef("Kafka", "Messaging", ("kafka",), ("kafka-python", "kafkajs")),
    SkillDef("Celery", "Messaging", ("celery",), ("celery",)),
    SkillDef("WebSockets", "Messaging", ("websocket", "socket.io"), ("websockets", "socket.io", "ws")),
    SkillDef("Microservices", "Architecture", ("microservice",), (), advanced=True),
    SkillDef("Testing", "Engineering", ("pytest", "unit test", "integration test", "jest", "vitest"), ("pytest", "jest", "vitest")),
)

# Conservative adjacency map. Only applied when the adjacent skill is *claimed*
# but not evidenced, and is always labelled as inference rather than evidence.
TRANSFERABLE = {
    "PyTorch": ("TensorFlow",),
    "React": ("Vue", "Svelte"),
    "FastAPI": ("Flask", "Django"),
    "PostgreSQL": ("MySQL",),
    "LangChain": ("LlamaIndex",),
    "Docker": ("Kubernetes",),
}

LEVEL_WEIGHT = {
    EvidenceLevel.implemented: 4,
    EvidenceLevel.used: 3,
    EvidenceLevel.documented: 2,
    EvidenceLevel.declared: 1,
    EvidenceLevel.inferred: 0,
}


def _alias_regex(alias: str) -> re.Pattern[str]:
    return re.compile(rf"(?<![A-Za-z0-9_]){re.escape(alias)}(?![A-Za-z0-9_])", re.IGNORECASE)


_COMPILED = {
    d.name: tuple(_alias_regex(a) for a in d.aliases) for d in SKILL_DEFS
}


def parse_dependencies(files: list[RepoFile]) -> dict[str, tuple[RepoFile, str]]:
    """Return package name -> (file, snippet) for dependency manifests."""
    found: dict[str, tuple[RepoFile, str]] = {}

    def record(name: str, file: RepoFile, snippet: str) -> None:
        key = name.strip().lower()
        if key and key not in found:
            found[key] = (file, snippet[:200])

    for file in files:
        if file.kind != "dependency":
            continue
        name = file.path.rsplit("/", 1)[-1].lower()
        content = file.content
        try:
            if name == "package.json":
                payload = json.loads(content)
                for section in ("dependencies", "devDependencies", "peerDependencies"):
                    for pkg, version in (payload.get(section) or {}).items():
                        record(pkg, file, f'"{pkg}": "{version}"')
                continue
            if name in {"requirements.txt", "requirements.in"}:
                for line in content.splitlines():
                    line = line.strip()
                    if not line or line.startswith("#") or line.startswith("-"):
                        continue
                    pkg = re.split(r"[<>=!~;\[\s]", line, 1)[0]
                    record(pkg, file, line)
                continue
            if name == "go.mod":
                for line in content.splitlines():
                    if "/" in line and not line.strip().startswith(("module", "go ")):
                        record(line.strip().split()[0], file, line.strip())
                    elif line.strip().startswith("require"):
                        parts = line.replace("require", "").strip().split()
                        if parts:
                            record(parts[0], file, line.strip())
                continue
            if name == "cargo.toml":
                section = None
                for line in content.splitlines():
                    s = line.strip()
                    if s.startswith("["):
                        section = s
                    elif section and "dependencies" in section and "=" in s:
                        record(s.split("=", 1)[0].strip(), file, s)
                continue
            if name in {"pyproject.toml", "setup.py", "setup.cfg", "pipfile", "gemfile", "composer.json", "pom.xml", "build.gradle", "build.gradle.kts"}:
                for match in re.finditer(r"[\"']([A-Za-z0-9_@./-]{2,60})[\"']", content):
                    token = match.group(1)
                    if any(ch.isdigit() for ch in token) and "." in token:
                        continue
                    record(token, file, match.group(0))
        except (json.JSONDecodeError, ValueError):
            continue
    return found


def detect_claimed_skills(resume_text: str) -> set[str]:
    lower = resume_text.lower()
    claimed = set()
    for skill in SKILL_DEFS:
        if any(regex.search(lower) for regex in _COMPILED[skill.name]):
            claimed.add(skill.name)
    return claimed


def _refs_for_skill(files: list[RepoFile], regexes: tuple[re.Pattern[str], ...], limit: int = 3) -> list[EvidenceRef]:
    refs: list[EvidenceRef] = []
    for file in files:
        for regex in regexes:
            match = regex.search(file.content)
            if not match:
                continue
            line = file.content.count("\n", 0, match.start()) + 1
            refs.append(
                EvidenceRef(
                    repo=file.repo,
                    path=file.path,
                    kind=file.kind,
                    snippet=_snippet_around(file.content, match.start()),
                    line_start=line,
                    url=file.url,
                )
            )
            break
        if len(refs) >= limit:
            break
    return refs


def analyse_skills(
    resume_text: str,
    files: list[RepoFile],
    patterns: list[PatternFinding],
    max_skills: int = 36,
) -> list[SkillNode]:
    claimed = detect_claimed_skills(resume_text)
    deps = parse_dependencies(files)
    nodes: list[SkillNode] = []

    for skill in SKILL_DEFS:
        is_claimed = skill.name in claimed
        refs = _refs_for_skill(files, _COMPILED[skill.name])
        dep_refs: list[EvidenceRef] = []
        for pkg in skill.packages:
            if pkg and pkg in deps:
                file, snippet = deps[pkg]
                dep_refs.append(
                    EvidenceRef(
                        repo=file.repo,
                        path=file.path,
                        kind=file.kind,
                        snippet=snippet,
                        url=file.url,
                    )
                )
        pattern_refs = [
            EvidenceRef(repo=p.repo, path=p.path, kind="source", snippet=p.snippet)
            for p in patterns
            if p.name in PATTERN_BY_SKILL.get(skill.name, set())
        ]

        source_refs = [r for r in refs if r.kind == "source"]
        readme_refs = [r for r in refs if r.kind == "readme"]

        level: EvidenceLevel | None = None
        if pattern_refs and (source_refs or pattern_refs):
            level = EvidenceLevel.implemented
        elif source_refs:
            level = EvidenceLevel.used
        elif readme_refs:
            level = EvidenceLevel.documented
        elif refs or dep_refs:
            level = EvidenceLevel.declared

        if not level:
            if not is_claimed:
                continue
            level = EvidenceLevel.declared
            rationale = "Claimed on the resume. No matching evidence was found in the supplied repositories."
            nodes.append(
                SkillNode(
                    name=skill.name,
                    category=skill.category,
                    claimed=True,
                    demonstrated=False,
                    evidence_level=level,
                    rationale=rationale,
                )
            )
            continue

        demonstrated = level in {EvidenceLevel.used, EvidenceLevel.implemented}

        # Advanced capabilities require implementation-level evidence.
        if skill.advanced and level in {EvidenceLevel.declared, EvidenceLevel.documented}:
            demonstrated = False
            rationale = (
                f"Only a {level.value} mention was found (dependency/docs). "
                "This does not establish that the capability was implemented."
            )
        elif level is EvidenceLevel.implemented:
            label = next(
                (p.label for p in patterns if p.name in PATTERN_BY_SKILL.get(skill.name, set())),
                "source implementation",
            )
            rationale = f"Demonstrated by {label.lower()} in the inspected source files."
        elif level is EvidenceLevel.used:
            rationale = "Used in source code, but no distinctive implementation pattern was detected."
        elif level is EvidenceLevel.documented:
            rationale = "Described in project documentation; source-level implementation was not found."
        else:
            rationale = "Declared in a dependency or configuration file. Declaration alone is not proof of expertise."

        if is_claimed and demonstrated:
            rationale = "Claimed on the resume and corroborated by repository evidence. " + rationale

        evidence = (pattern_refs + source_refs + readme_refs + dep_refs)[:3]
        nodes.append(
            SkillNode(
                name=skill.name,
                category=skill.category,
                claimed=is_claimed,
                demonstrated=demonstrated,
                evidence_level=level,
                rationale=rationale,
                evidence=evidence,
            )
        )

    by_name = {node.name: node for node in nodes}
    for base, targets in TRANSFERABLE.items():
        base_node = by_name.get(base)
        if not base_node or not base_node.demonstrated:
            continue
        for target in targets:
            node = by_name.get(target)
            if node and node.claimed and not node.demonstrated:
                node.transferable = True
                node.evidence_level = EvidenceLevel.inferred
                node.rationale = (
                    f"Inference, not evidence: {target} is adjacent to the demonstrated {base} skill, "
                    "but no direct repository evidence for it was found."
                )

    nodes.sort(
        key=lambda n: (
            not n.demonstrated,
            not n.claimed,
            -LEVEL_WEIGHT.get(n.evidence_level, 0),
            n.name,
        )
    )
    demonstrated_nodes = [n for n in nodes if n.demonstrated]
    rest = [n for n in nodes if not n.demonstrated]
    return (demonstrated_nodes + rest)[:max_skills]
