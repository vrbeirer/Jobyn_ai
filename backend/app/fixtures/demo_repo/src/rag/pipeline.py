from sentence_transformers import SentenceTransformer
import faiss
import numpy as np

from src.llm.router import generate

model = SentenceTransformer("all-MiniLM-L6-v2")


def build_index(documents: list[str]):
    embeddings = model.encode(documents, normalize_embeddings=True)
    index = faiss.IndexFlatIP(embeddings.shape[1])
    index.add(np.asarray(embeddings, dtype="float32"))
    return index


def retrieve(query: str, documents: list[str], index, top_k: int = 4) -> list[str]:
    query_vector = model.encode([query], normalize_embeddings=True)
    scores, ids = index.search(np.asarray(query_vector, dtype="float32"), top_k)
    return [documents[i] for i in ids[0] if i >= 0]


def answer(query: str, documents: list[str], index) -> str:
    context = "\n\n".join(retrieve(query, documents, index))
    prompt = f"Use the context to answer.\n\nContext:\n{context}\n\nQuestion: {query}"
    return generate(prompt)
