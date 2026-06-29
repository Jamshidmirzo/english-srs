from datetime import datetime, date

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import UserWord, ReviewLog, UserProgression, DailyProgress
from app.schemas import ReviewSubmitRequest, ReviewSubmitResponse
from app.srs.engine import compute_next_bucket, next_review_datetime

router = APIRouter(prefix="/api/review", tags=["review"])


async def _get_progression(db: AsyncSession) -> UserProgression:
    result = await db.execute(select(UserProgression).limit(1))
    return result.scalar_one_or_none()


async def _get_daily(db: AsyncSession, today: date) -> DailyProgress | None:
    result = await db.execute(
        select(DailyProgress).where(DailyProgress.date == today)
    )
    return result.scalar_one_or_none()


@router.post("/submit", response_model=ReviewSubmitResponse)
async def submit_review(
    body: ReviewSubmitRequest,
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> ReviewSubmitResponse:
    uw = await db.get(UserWord, body.user_word_id)
    if uw is None:
        raise HTTPException(status_code=404, detail="UserWord not found")

    prog = await _get_progression(db)
    today = date.today()
    dp = await _get_daily(db, today)

    bucket_before = uw.bucket
    is_new_word = (bucket_before == "new")

    # Compute new bucket
    new_bucket = compute_next_bucket(bucket_before, body.was_correct, uw.is_known_preset)
    new_review_at = next_review_datetime(new_bucket)

    # Update UserWord
    uw.bucket = new_bucket
    uw.next_review_at = new_review_at
    uw.last_reviewed_at = datetime.utcnow()
    uw.total_reviews += 1
    if body.was_correct:
        uw.total_correct += 1
        uw.correct_streak += 1
    else:
        uw.correct_streak = 0

    # Insert ReviewLog
    log = ReviewLog(
        word_id=uw.word_id,
        was_correct=body.was_correct,
        exercise_type=body.exercise_type,
        response_ms=body.response_ms,
        bucket_before=bucket_before,
        bucket_after=new_bucket,
        created_at=datetime.utcnow(),
    )
    db.add(log)

    # Update DailyProgress
    day_completed = False
    new_streak = prog.current_streak if prog else 0

    if dp is not None:
        dp.reviews_completed += 1
        if is_new_word and body.was_correct and bucket_before == "new":
            dp.new_words_learned += 1

        target = dp.new_words_target
        if not dp.is_completed and dp.new_words_learned >= target and target > 0:
            dp.is_completed = True
            dp.completed_at = datetime.utcnow()
            day_completed = True

            if prog:
                # Update streak
                yesterday = date.fromordinal(today.toordinal() - 1)
                if prog.last_completed_day == yesterday or prog.last_completed_day is None:
                    prog.current_streak += 1
                else:
                    prog.current_streak = 1
                if prog.current_streak > prog.longest_streak:
                    prog.longest_streak = prog.current_streak
                prog.last_completed_day = today
                prog.total_days_completed += 1

                # Level up
                if prog.progression_level < 30:
                    prog.progression_level += 1

                new_streak = prog.current_streak

    # Update mastered count
    is_mastered = (new_bucket == "mastered")
    if is_mastered and prog and bucket_before != "mastered":
        prog.mastered_count += 1

    await db.commit()

    return ReviewSubmitResponse(
        new_bucket=new_bucket,
        next_review_at=new_review_at,
        is_mastered=is_mastered,
        day_completed=day_completed,
        new_streak=new_streak,
    )
