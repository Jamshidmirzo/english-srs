import random
from datetime import datetime, date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import Word, UserWord, UserProgression, DailyProgress
from app.schemas import QueueWordOut, QueueResponse, MatchPairItem, MatchBatchResponse
from app.srs.engine import compute_daily_target

router = APIRouter(prefix="/api/queue", tags=["queue"])

EXERCISE_TYPES = ["flashcard", "multiple_choice", "fill_blank", "typing"]


def _assign_exercise(bucket: str) -> str:
    if bucket == "new":
        return random.choice(["flashcard", "typing"])
    if bucket == "learning_1d":
        return random.choices(["flashcard", "typing", "multiple_choice"], weights=[0.4, 0.3, 0.3], k=1)[0]
    return random.choices(EXERCISE_TYPES, weights=[0.25, 0.25, 0.25, 0.25], k=1)[0]


async def _get_or_create_progression(db: AsyncSession) -> UserProgression:
    result = await db.execute(select(UserProgression).limit(1))
    prog = result.scalar_one_or_none()
    if prog is None:
        prog = UserProgression()
        db.add(prog)
        await db.commit()
        await db.refresh(prog)
    return prog


async def _get_or_create_daily(
    db: AsyncSession, today: date, target: int
) -> DailyProgress:
    result = await db.execute(
        select(DailyProgress).where(DailyProgress.date == today)
    )
    dp = result.scalar_one_or_none()
    if dp is None:
        dp = DailyProgress(date=today, new_words_target=target)
        db.add(dp)
        await db.commit()
        await db.refresh(dp)
    return dp


@router.get("/today", response_model=QueueResponse)
async def get_today_queue(
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> QueueResponse:
    prog = await _get_or_create_progression(db)

    if not prog.onboarding_done:
        raise HTTPException(status_code=400, detail="Onboarding not complete")

    today = date.today()
    new_level, target = compute_daily_target(
        prog.progression_level, prog.last_completed_day, today
    )

    # Apply rollback if needed
    if new_level != prog.progression_level:
        prog.progression_level = new_level
        await db.commit()
        await db.refresh(prog)

    dp = await _get_or_create_daily(db, today, target)
    already_learned = dp.new_words_learned

    # No limit — return ALL new words available
    new_result = await db.execute(
        select(UserWord, Word)
        .join(Word, UserWord.word_id == Word.id)
        .where(UserWord.bucket == "new")
        .order_by(UserWord.next_review_at)
    )
    new_pairs = new_result.all()

    # All overdue reviews, no cap
    now = datetime.utcnow()
    review_result = await db.execute(
        select(UserWord, Word)
        .join(Word, UserWord.word_id == Word.id)
        .where(
            UserWord.bucket != "new",
            UserWord.next_review_at <= now,
        )
        .order_by(UserWord.next_review_at)
    )
    review_pairs = review_result.all()

    def _to_queue_word(uw: UserWord, w: Word) -> QueueWordOut:
        return QueueWordOut(
            id=uw.id,
            word_id=w.id,
            word=w.word,
            translation_ru=w.translation_ru,
            definition_en=w.definition_en,
            example_en=w.example_en,
            part_of_speech=w.part_of_speech,
            cefr_level=w.cefr_level,
            exercise_type=_assign_exercise(uw.bucket),
            bucket=uw.bucket,
        )

    new_words = [_to_queue_word(uw, w) for uw, w in new_pairs]
    review_words = [_to_queue_word(uw, w) for uw, w in review_pairs]

    return QueueResponse(
        new_words=new_words,
        review_words=review_words,
        daily_target=target,
        daily_done=already_learned,
        progression_level=prog.progression_level,
    )


@router.get("/match-batch", response_model=MatchBatchResponse)
async def get_match_batch(
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> MatchBatchResponse:
    """Return 6 words for a match-pairs mini-game."""
    now = datetime.utcnow()
    # Prefer due reviews, fall back to new words
    result = await db.execute(
        select(UserWord, Word)
        .join(Word, UserWord.word_id == Word.id)
        .where(UserWord.next_review_at <= now)
        .order_by(func.random())
        .limit(6)
    )
    pairs = result.all()

    # If less than 6 due, fill from new words
    if len(pairs) < 6:
        existing_ids = {uw.id for uw, _ in pairs}
        extra_result = await db.execute(
            select(UserWord, Word)
            .join(Word, UserWord.word_id == Word.id)
            .where(UserWord.id.notin_(existing_ids))
            .order_by(func.random())
            .limit(6 - len(pairs))
        )
        pairs += extra_result.all()

    return MatchBatchResponse(
        pairs=[
            MatchPairItem(
                user_word_id=uw.id,
                word_id=w.id,
                word=w.word,
                translation_ru=w.translation_ru,
            )
            for uw, w in pairs
        ]
    )
