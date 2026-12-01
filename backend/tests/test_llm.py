import httpx
import pytest

from app.config import settings
from app.services.llm import LLMClient


@pytest.mark.asyncio
async def test_openrouter_returns_validated_explanations(monkeypatch):
    monkeypatch.setattr(settings, "openrouter_api_key", "test-key")
    client = LLMClient()

    def handler(request: httpx.Request) -> httpx.Response:
        assert request.headers["Authorization"] == "Bearer test-key"
        return httpx.Response(
            200,
            json={
                "choices": [
                    {
                        "message": {
                            "content": '{"explanations":[{"id":0,"explanation":"The router falls back to Gemini."}]}'
                        }
                    }
                ]
            },
        )

    client._client = httpx.AsyncClient(
        transport=httpx.MockTransport(handler),
        base_url="https://openrouter.ai/api/v1",
        headers={"Authorization": "Bearer test-key"},
    )
    result = await client.explain_claims([{"id": 0, "claim": "failover", "evidence": []}])
    assert result == {0: "The router falls back to Gemini."}
    await client.close()


@pytest.mark.asyncio
async def test_openrouter_rate_limit_returns_empty(monkeypatch):
    monkeypatch.setattr(settings, "openrouter_api_key", "test-key")
    monkeypatch.setattr(settings, "openrouter_max_retries", 0)
    client = LLMClient()

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(429, headers={"retry-after": "0"}, json={})

    client._client = httpx.AsyncClient(
        transport=httpx.MockTransport(handler), base_url="https://openrouter.ai/api/v1"
    )
    assert await client.explain_claims([{"id": 0, "claim": "x", "evidence": []}]) == {}
    await client.close()


@pytest.mark.asyncio
async def test_openrouter_rejected_request_returns_empty(monkeypatch):
    monkeypatch.setattr(settings, "openrouter_api_key", "test-key")
    client = LLMClient()

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(404, json={"error": {"message": "model not found"}})

    client._client = httpx.AsyncClient(
        transport=httpx.MockTransport(handler), base_url="https://openrouter.ai/api/v1"
    )
    assert await client.explain_claims([{"id": 0, "claim": "x", "evidence": []}]) == {}
    await client.close()


@pytest.mark.asyncio
async def test_openrouter_malformed_json_is_discarded(monkeypatch):
    monkeypatch.setattr(settings, "openrouter_api_key", "test-key")
    client = LLMClient()

    def handler(request: httpx.Request) -> httpx.Response:
        return httpx.Response(200, json={"choices": [{"message": {"content": "not json"}}]})

    client._client = httpx.AsyncClient(
        transport=httpx.MockTransport(handler), base_url="https://openrouter.ai/api/v1"
    )
    assert await client.explain_claims([{"id": 0, "claim": "x", "evidence": []}]) == {}
    await client.close()
