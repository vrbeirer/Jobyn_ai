import os

from groq import Groq
import google.generativeai as genai

genai.configure(api_key=os.environ.get("GEMINI_API_KEY", ""))
groq_client = Groq(api_key=os.environ.get("GROQ_API_KEY", ""))


def call_groq(prompt: str) -> str:
    response = groq_client.chat.completions.create(
        model="llama-3.1-8b-instant",
        messages=[{"role": "user", "content": prompt}],
    )
    return response.choices[0].message.content


def call_gemini(prompt: str) -> str:
    model = genai.GenerativeModel("gemini-1.5-flash")
    response = model.generate_content(prompt)
    return response.text


def generate(prompt: str) -> str:
    try:
        return call_groq(prompt)
    except Exception:
        return call_gemini(prompt)


def stream_tokens(prompt: str):
    raise NotImplementedError("streaming is not implemented")
