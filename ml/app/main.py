"""Inference service. AI output is a hint for the doctor, never a diagnosis."""

from fastapi import FastAPI

app = FastAPI(title="rak-ml", version="0.1.0")


@app.get("/health")
def health() -> dict:
    return {"status": "ok"}
