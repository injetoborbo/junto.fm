from __future__ import annotations

import hashlib
import os
from pathlib import Path
from typing import Any

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException
from pydantic import BaseModel, Field
from pydantic_settings import BaseSettings, SettingsConfigDict
from qdrant_client import QdrantClient, models


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    openai_api_key: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    embedding_model: str = "text-embedding-3-small"
    embedding_dimension: int = 1536
    qdrant_url: str = "http://127.0.0.1:6333"
    qdrant_collection: str = "junto_memory"
    api_key: str = ""
    max_file_bytes: int = 500_000
    chunk_size: int = 1200
    chunk_overlap: int = 180


settings = Settings()
app = FastAPI(title="Junto Memory RAG", version="0.1.0",
              description="Retrieval service for Junto.fm engineering context.")
qdrant = QdrantClient(url=settings.qdrant_url)

ALLOWED_SUFFIXES = {
    ".md", ".mdx", ".txt", ".json", ".yml", ".yaml", ".toml",
    ".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".py", ".sql",
    ".html", ".css", ".scss"
}
IGNORED_PARTS = {
    ".git", "node_modules", "dist", "build", ".next", ".venv",
    "venv", "__pycache__", "coverage", ".cache"
}
SENSITIVE_NAMES = {
    ".env", ".env.local", ".env.production", "id_rsa", "id_ed25519",
    "credentials.json", "service-account.json"
}


class IngestRequest(BaseModel):
    root_path: str = Field(..., description="Local path to the Junto.fm checkout")
    max_files: int = Field(default=5000, ge=1, le=20000)


class QueryRequest(BaseModel):
    question: str = Field(..., min_length=3, max_length=4000)
    limit: int = Field(default=5, ge=1, le=20)


def require_api_key(x_api_key: str | None = Header(default=None)) -> None:
    if settings.api_key and x_api_key != settings.api_key:
        raise HTTPException(status_code=401, detail="Invalid API key")


def ensure_collection() -> None:
    collections = qdrant.get_collections().collections
    if not any(c.name == settings.qdrant_collection for c in collections):
        qdrant.create_collection(
            collection_name=settings.qdrant_collection,
            vectors_config=models.VectorParams(
                size=settings.embedding_dimension,
                distance=models.Distance.COSINE,
            ),
        )


async def embed(texts: list[str]) -> list[list[float]]:
    if not settings.openai_api_key:
        raise HTTPException(status_code=503, detail="Configure OPENAI_API_KEY in memory-rag/.env")
    url = settings.openai_base_url.rstrip("/") + "/embeddings"
    headers = {"Authorization": f"Bearer {settings.openai_api_key}"}
    payload = {"model": settings.embedding_model, "input": texts}
    async with httpx.AsyncClient(timeout=60) as client:
        response = await client.post(url, headers=headers, json=payload)
        response.raise_for_status()
        data = response.json()["data"]
    data.sort(key=lambda item: item["index"])
    vectors = [item["embedding"] for item in data]
    if any(len(v) != settings.embedding_dimension for v in vectors):
        raise HTTPException(status_code=502, detail="Embedding dimension does not match EMBEDDING_DIMENSION")
    return vectors


def split_text(text: str) -> list[str]:
    text = text.replace("\r\n", "\n").strip()
    if not text:
        return []
    chunks: list[str] = []
    start = 0
    while start < len(text):
        end = min(len(text), start + settings.chunk_size)
        if end < len(text):
            boundary = text.rfind("\n", start, end)
            if boundary > start + settings.chunk_size // 2:
                end = boundary
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end >= len(text):
            break
        start = max(end - settings.chunk_overlap, start + 1)
    return chunks


def iter_source_files(root: Path, max_files: int):
    count = 0
    for path in root.rglob("*"):
        if count >= max_files:
            break
        if not path.is_file() or any(part in IGNORED_PARTS for part in path.parts):
            continue
        if path.name.lower() in SENSITIVE_NAMES or path.suffix.lower() not in ALLOWED_SUFFIXES:
            continue
        try:
            if path.stat().st_size > settings.max_file_bytes:
                continue
        except OSError:
            continue
        count += 1
        yield path


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "junto-memory-rag"}


@app.post("/ingest", dependencies=[Depends(require_api_key)])
async def ingest(request: IngestRequest) -> dict[str, Any]:
    root = Path(request.root_path).expanduser().resolve()
    if not root.exists() or not root.is_dir():
        raise HTTPException(status_code=400, detail="root_path must be an existing directory")

    ensure_collection()
    points: list[models.PointStruct] = []
    files_seen = 0
    chunks_seen = 0

    for path in iter_source_files(root, request.max_files):
        try:
            content = path.read_text(encoding="utf-8")
        except (UnicodeDecodeError, OSError):
            continue
        relative = str(path.relative_to(root)).replace("\\", "/")
        chunks = split_text(content)
        if not chunks:
            continue
        vectors = await embed(chunks)
        files_seen += 1
        for index, (chunk, vector) in enumerate(zip(chunks, vectors)):
            digest = hashlib.sha256(f"{relative}:{index}:{chunk}".encode()).hexdigest()
            points.append(models.PointStruct(
                id=digest[:32],
                vector=vector,
                payload={
                    "source": relative,
                    "chunk": index,
                    "text": chunk,
                    "kind": "repository_file",
                },
            ))
            chunks_seen += 1
        if len(points) >= 100:
            qdrant.upsert(collection_name=settings.qdrant_collection, points=points)
            points.clear()

    if points:
        qdrant.upsert(collection_name=settings.qdrant_collection, points=points)

    return {
        "status": "indexed",
        "root_path": str(root),
        "files_indexed": files_seen,
        "chunks_indexed": chunks_seen,
        "collection": settings.qdrant_collection,
        "note": "This MVP upserts current chunks but does not yet remove stale chunks from deleted/changed files.",
    }


@app.post("/query", dependencies=[Depends(require_api_key)])
async def query(request: QueryRequest) -> dict[str, Any]:
    ensure_collection()
    vector = (await embed([request.question]))[0]
    result = qdrant.query_points(
        collection_name=settings.qdrant_collection,
        query=vector,
        limit=request.limit,
        with_payload=True,
    )
    matches = []
    for point in result.points:
        payload = point.payload or {}
        matches.append({
            "score": point.score,
            "source": payload.get("source"),
            "chunk": payload.get("chunk"),
            "text": payload.get("text"),
        })
    return {"question": request.question, "results": matches}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="127.0.0.1", port=8765, reload=True)
