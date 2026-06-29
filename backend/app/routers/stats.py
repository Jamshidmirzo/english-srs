from datetime import datetime, date, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select, func, and_, Integer as SAInteger
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import Word, UserWord, UserProgression, ReviewLog, DailyProgress
from app.schemas import StatsResponse, DayHistoryItem, WordListResponse, WordListItem, WordHistoryDay
from app.srs.engine import compute_cefr, compute_daily_target

router = APIRouter(prefix="/api/stats", tags=["stats"])


@router.get("", response_model=StatsResponse)
async def get_stats(
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> StatsResponse:
    # Progression
    prog_result = await db.execute(select(UserProgression).limit(1))
    prog = prog_result.scalar_one_or_none()

    current_streak = 0
    longest_streak = 0
    progression_level = 1
    mastered_count = 0

    if prog:
        current_streak = prog.current_streak
        longest_streak = prog.longest_streak
        progression_level = prog.progression_level
        mastered_count = prog.mastered_count

    # Total words in chosen set
    total_words = 0
    if prog and prog.chosen_set_id:
        total_result = await db.execute(
            select(func.count()).where(Word.set_id == prog.chosen_set_id)
        )
        total_words = total_result.scalar_one()

    # UserWord counts
    bucket_counts: dict[str, int] = {}
    bucket_result = await db.execute(
        select(UserWord.bucket, func.count()).group_by(UserWord.bucket)
    )
    for bucket, cnt in bucket_result.all():
        bucket_counts[bucket] = cnt

    words_mastered = bucket_counts.get("mastered", 0)
    words_known_preset = bucket_counts.get("known", 0)
    learning_buckets = ["learning_1d", "learning_3d", "learning_7d", "learning_14d", "learning_30d"]
    words_in_progress = sum(bucket_counts.get(b, 0) for b in learning_buckets)

    # 7-day accuracy
    week_ago = datetime.utcnow() - timedelta(days=7)
    acc_result = await db.execute(
        select(
            func.count().label("total"),
            func.sum(ReviewLog.was_correct.cast(SAInteger)).label("correct"),
        ).where(ReviewLog.created_at >= week_ago)
    )
    row = acc_result.one()
    accuracy_7d = (row.correct or 0) / row.total if row.total else 0.0

    # Today's reviews
    today = date.today()
    today_result = await db.execute(
        select(DailyProgress).where(DailyProgress.date == today)
    )
    dp_today = today_result.scalar_one_or_none()

    reviews_today = dp_today.reviews_completed if dp_today else 0
    daily_done = dp_today.new_words_learned if dp_today else 0

    # Daily target
    _, daily_target = compute_daily_target(
        progression_level, prog.last_completed_day if prog else None, today
    )

    # CEFR
    cefr_level, cefr_next, cefr_progress = compute_cefr(mastered_count)

    # 30-day history
    history_result = await db.execute(
        select(DailyProgress)
        .where(DailyProgress.date >= today - timedelta(days=29))
        .order_by(DailyProgress.date.desc())
    )
    history_rows = history_result.scalars().all()
    history_map = {row.date: row for row in history_rows}

    history: list[DayHistoryItem] = []
    for i in range(29, -1, -1):
        d = today - timedelta(days=i)
        row = history_map.get(d)
        history.append(
            DayHistoryItem(
                date=d.isoformat(),
                new_learned=row.new_words_learned if row else 0,
                reviews=row.reviews_completed if row else 0,
                completed=row.is_completed if row else False,
            )
        )

    return StatsResponse(
        total_words=total_words,
        words_in_progress=words_in_progress,
        words_mastered=words_mastered,
        words_known_preset=words_known_preset,
        current_streak=current_streak,
        longest_streak=longest_streak,
        progression_level=progression_level,
        accuracy_7d=round(accuracy_7d, 4),
        reviews_today=reviews_today,
        daily_target=daily_target,
        daily_done=daily_done,
        cefr_level=cefr_level,
        cefr_next=cefr_next,
        cefr_progress=round(cefr_progress, 4),
        history=history,
    )


@router.get("/words/today", response_model=WordListResponse)
async def get_today_words(
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> WordListResponse:
    """All words in today's queue with their status."""
    today = date.today()
    today_start = datetime.combine(today, datetime.min.time())

    # Which word_ids had a correct review today
    correct_today_result = await db.execute(
        select(ReviewLog.word_id)
        .where(ReviewLog.created_at >= today_start, ReviewLog.was_correct == True)
        .distinct()
    )
    correct_today = {row[0] for row in correct_today_result.all()}

    # All user words that are in the pipeline (not known preset, not mastered)
    result = await db.execute(
        select(UserWord, Word)
        .join(Word, UserWord.word_id == Word.id)
        .where(UserWord.bucket.notin_(["mastered"]))
        .order_by(UserWord.next_review_at)
    )
    pairs = result.all()

    items = [
        WordListItem(
            user_word_id=uw.id,
            word_id=w.id,
            word=w.word,
            translation_ru=w.translation_ru,
            part_of_speech=w.part_of_speech,
            cefr_level=w.cefr_level,
            definition_en=w.definition_en,
            example_en=w.example_en,
            bucket=uw.bucket,
            is_learned_today=w.id in correct_today,
            total_correct=uw.total_correct,
            total_reviews=uw.total_reviews,
        )
        for uw, w in pairs
    ]
    return WordListResponse(words=items, date=today.isoformat())


@router.get("/words/history", response_model=list[WordHistoryDay])
async def get_word_history(
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> list[WordHistoryDay]:
    """Words that were first learned (bucket changed from new) per day, last 30 days."""
    today = date.today()
    cutoff = datetime.utcnow() - timedelta(days=30)

    # Find first correct review per word (first time they moved out of 'new')
    result = await db.execute(
        select(ReviewLog.word_id, func.min(ReviewLog.created_at).label("first_at"))
        .where(
            ReviewLog.was_correct == True,
            ReviewLog.bucket_before == "new",
            ReviewLog.created_at >= cutoff,
        )
        .group_by(ReviewLog.word_id)
        .order_by(func.min(ReviewLog.created_at).desc())
    )
    word_first_seen = {row.word_id: row.first_at for row in result.all()}

    if not word_first_seen:
        return []

    # Fetch word details
    words_result = await db.execute(
        select(UserWord, Word)
        .join(Word, UserWord.word_id == Word.id)
        .where(Word.id.in_(list(word_first_seen.keys())))
    )
    word_map = {w.id: (uw, w) for uw, w in words_result.all()}

    # Group by date
    from collections import defaultdict
    by_date: dict[str, list[WordListItem]] = defaultdict(list)
    for word_id, first_at in word_first_seen.items():
        day_str = first_at.date().isoformat()
        if word_id in word_map:
            uw, w = word_map[word_id]
            by_date[day_str].append(WordListItem(
                user_word_id=uw.id,
                word_id=w.id,
                word=w.word,
                translation_ru=w.translation_ru,
                part_of_speech=w.part_of_speech,
                cefr_level=w.cefr_level,
                definition_en=w.definition_en,
                example_en=w.example_en,
                bucket=uw.bucket,
                is_learned_today=(first_at.date() == today),
                total_correct=uw.total_correct,
                total_reviews=uw.total_reviews,
            ))

    return [
        WordHistoryDay(date=d, words=words)
        for d, words in sorted(by_date.items(), reverse=True)
    ]
