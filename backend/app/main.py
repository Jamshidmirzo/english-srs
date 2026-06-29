import json
import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.database import engine, Base
from app.models import WordSet, Word
from app.routers import auth, words, queue, review, stats, test

app = FastAPI(title="English SRS", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://localhost:3000",
        "http://localhost:4173",
        "https://operify.vercel.app",
        "https://operify-gamma.vercel.app",
        "https://operify-opercoder-s-projects.vercel.app",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Routers
app.include_router(auth.router)
app.include_router(words.router)
app.include_router(queue.router)
app.include_router(review.router)
app.include_router(stats.router)
app.include_router(test.router)


async def seed_if_empty() -> None:
    """Seed the database with initial word sets and words if empty."""
    from sqlalchemy import select, func
    from sqlalchemy.ext.asyncio import AsyncSession
    from app.database import AsyncSessionLocal

    async with AsyncSessionLocal() as db:
        count_result = await db.execute(select(func.count()).select_from(WordSet))
        if count_result.scalar_one() > 0:
            return  # Already seeded

        seed_path = Path(__file__).parent.parent / "seeds" / "words.json"
        if not seed_path.exists():
            print("WARNING: seeds/words.json not found, skipping seed.")
            return

        with open(seed_path, "r", encoding="utf-8") as f:
            data = json.load(f)

        for set_data in data:
            ws = WordSet(
                name=set_data["set"],
                description=set_data.get("description", ""),
                level=set_data.get("level", "B1"),
                emoji=set_data.get("emoji", "📚"),
                size=len(set_data["words"]),
            )
            db.add(ws)
            await db.flush()  # get ws.id

            for w_data in set_data["words"]:
                # Check for duplicate word (word column is unique)
                existing = await db.execute(
                    select(Word).where(Word.word == w_data["word"])
                )
                if existing.scalar_one_or_none() is not None:
                    continue
                word = Word(
                    word=w_data["word"],
                    translation_ru=w_data["translation_ru"],
                    part_of_speech=w_data.get("part_of_speech", "word"),
                    cefr_level=w_data.get("cefr_level", "B1"),
                    definition_en=w_data.get("definition_en", ""),
                    example_en=w_data.get("example_en", ""),
                    set_id=ws.id,
                )
                db.add(word)

        await db.commit()
        print("Database seeded successfully.")


@app.on_event("startup")
async def startup() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    await seed_if_empty()


@app.get("/api/health")
async def health() -> dict:
    return {"status": "ok"}


# Mount frontend static files (after build) — must be last
_dist_path = Path(__file__).parent.parent.parent / "frontend" / "dist"
if _dist_path.exists():
    app.mount("/", StaticFiles(directory=str(_dist_path), html=True), name="static")
