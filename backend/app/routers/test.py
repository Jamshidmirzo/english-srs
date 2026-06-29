import random
from datetime import datetime

from fastapi import APIRouter, Depends, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import Word, UserWord, ReviewLog
from app.schemas import QueueWordOut

router = APIRouter(prefix="/api/test", tags=["test"])

EXERCISE_TYPES = ["flashcard", "typing", "multiple_choice", "fill_blank"]


@router.get("/words", response_model=list[QueueWordOut])
async def get_test_words(
    count: int = Query(20, ge=1, le=200),
    mode: str = Query("all"),  # "all" | "new" | "learning" | "known" | "mastered"
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> list[QueueWordOut]:
    """Return random words for a test session based on mode."""
    q = select(UserWord, Word).join(Word, UserWord.word_id == Word.id)

    if mode == "new":
        q = q.where(UserWord.bucket == "new")
    elif mode == "learning":
        q = q.where(UserWord.bucket.like("learning_%"))
    elif mode == "known":
        q = q.where(UserWord.bucket == "known")
    elif mode == "mastered":
        q = q.where(UserWord.bucket == "mastered")
    else:  # "all" — exclude words never touched
        q = q.where(UserWord.bucket != "new")

    q = q.order_by(func.random()).limit(count)
    result = await db.execute(q)
    pairs = result.all()

    # Assign random exercise types
    return [
        QueueWordOut(
            id=uw.id,
            word_id=w.id,
            word=w.word,
            translation_ru=w.translation_ru,
            definition_en=w.definition_en,
            example_en=w.example_en,
            part_of_speech=w.part_of_speech,
            cefr_level=w.cefr_level,
            exercise_type=random.choice(EXERCISE_TYPES),
            bucket=uw.bucket,
        )
        for uw, w in pairs
    ]


@router.post("/submit")
async def submit_test_result(
    body: dict,
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> dict:
    """
    Submit full test results.
    body: { results: [{user_word_id, was_correct, exercise_type}] }
    Writes to ReviewLog but does NOT change SRS buckets (it's a test, not a review).
    """
    results = body.get("results", [])
    now = datetime.utcnow()

    for item in results:
        uw_id = item.get("user_word_id")
        was_correct = item.get("was_correct", False)
        exercise_type = item.get("exercise_type", "test")

        uw = await db.get(UserWord, uw_id)
        if not uw:
            continue

        log = ReviewLog(
            word_id=uw.word_id,
            was_correct=was_correct,
            exercise_type=f"test_{exercise_type}",
            response_ms=item.get("response_ms", 0),
            bucket_before=uw.bucket,
            bucket_after=uw.bucket,  # no change
            created_at=now,
        )
        db.add(log)

    await db.commit()
    return {"ok": True}
