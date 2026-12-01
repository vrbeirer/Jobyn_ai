from fastapi import FastAPI

from src.llm.router import generate

app = FastAPI()


@app.get("/health")
def health():
    return {"status": "ok"}


@app.post("/ask")
def ask(payload: dict):
    return {"answer": generate(payload.get("prompt", ""))}
