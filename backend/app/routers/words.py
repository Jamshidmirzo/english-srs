import random
from datetime import datetime, timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.auth import get_current_user
from app.database import get_db
from app.models import Word, WordSet, UserProgression, UserWord
from app.schemas import (
    WordSetOut,
    OnboardingWordOut,
    MarkWordsRequest,
    DistractorOut,
)

router = APIRouter(prefix="/api/words", tags=["words"])


async def _get_progression(db: AsyncSession) -> UserProgression:
    result = await db.execute(select(UserProgression).limit(1))
    prog = result.scalar_one_or_none()
    if prog is None:
        prog = UserProgression()
        db.add(prog)
        await db.commit()
        await db.refresh(prog)
    return prog


# ── Word Sets ─────────────────────────────────────────────────────────────────

@router.get("/sets", response_model=list[WordSetOut])
async def list_sets(
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> list[WordSetOut]:
    result = await db.execute(select(WordSet).order_by(WordSet.id))
    sets = result.scalars().all()
    return [WordSetOut.model_validate(s) for s in sets]


@router.post("/choose-set/{set_id}")
async def choose_set(
    set_id: int,
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> dict:
    ws = await db.get(WordSet, set_id)
    if ws is None:
        raise HTTPException(status_code=404, detail="WordSet not found")

    prog = await _get_progression(db)
    prog.chosen_set_id = set_id
    prog.onboarding_done = False
    await db.commit()
    return {"ok": True, "set_id": set_id}


# ── Onboarding ────────────────────────────────────────────────────────────────

@router.get("/onboarding", response_model=dict)
async def onboarding_words(
    page: int = Query(1, ge=1),
    page_size: int = Query(30, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> dict:
    prog = await _get_progression(db)
    if prog.chosen_set_id is None:
        raise HTTPException(status_code=400, detail="No word set chosen")

    offset = (page - 1) * page_size
    result = await db.execute(
        select(Word)
        .where(Word.set_id == prog.chosen_set_id)
        .order_by(Word.id)
        .offset(offset)
        .limit(page_size)
    )
    words = result.scalars().all()

    total_result = await db.execute(
        select(func.count()).where(Word.set_id == prog.chosen_set_id)
    )
    total = total_result.scalar_one()

    # Get existing UserWord statuses for this page
    word_ids = [w.id for w in words]
    uw_result = await db.execute(
        select(UserWord).where(UserWord.word_id.in_(word_ids))
    )
    user_words = {uw.word_id: uw for uw in uw_result.scalars().all()}

    items = []
    for w in words:
        uw = user_words.get(w.id)
        if uw is None:
            status_val = None
        elif uw.is_known_preset:
            status_val = "known"
        else:
            status_val = "unknown"
        items.append(
            OnboardingWordOut(
                id=w.id,
                word=w.word,
                translation_ru=w.translation_ru,
                part_of_speech=w.part_of_speech,
                cefr_level=w.cefr_level,
                status=status_val,
            )
        )

    return {
        "words": [i.model_dump() for i in items],
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": (total + page_size - 1) // page_size,
    }


# ── Mark Words ────────────────────────────────────────────────────────────────

@router.post("/mark")
async def mark_words(
    body: MarkWordsRequest,
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> dict:
    now = datetime.utcnow()

    # Process known words
    for word_id in body.word_ids_known:
        result = await db.execute(
            select(UserWord).where(UserWord.word_id == word_id)
        )
        uw = result.scalar_one_or_none()
        if uw is None:
            uw = UserWord(
                word_id=word_id,
                bucket="known",
                is_known_preset=True,
                next_review_at=now + timedelta(days=14),
            )
            db.add(uw)
        else:
            uw.bucket = "known"
            uw.is_known_preset = True
            uw.next_review_at = now + timedelta(days=14)

    # Process unknown words
    for word_id in body.word_ids_unknown:
        result = await db.execute(
            select(UserWord).where(UserWord.word_id == word_id)
        )
        uw = result.scalar_one_or_none()
        if uw is None:
            uw = UserWord(
                word_id=word_id,
                bucket="new",
                is_known_preset=False,
                next_review_at=now,
            )
            db.add(uw)
        else:
            uw.bucket = "new"
            uw.is_known_preset = False
            uw.next_review_at = now

    await db.commit()

    # Check if onboarding is complete (all pages marked)
    prog = await _get_progression(db)
    total_result = await db.execute(
        select(func.count()).where(Word.set_id == prog.chosen_set_id)
    )
    total = total_result.scalar_one()

    marked_result = await db.execute(
        select(func.count()).select_from(UserWord).join(Word).where(
            Word.set_id == prog.chosen_set_id
        )
    )
    marked = marked_result.scalar_one()

    return {"ok": True, "marked": marked, "total": total}


@router.post("/complete-onboarding")
async def complete_onboarding(
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> dict:
    prog = await _get_progression(db)

    # Any words in chosen set that have no UserWord yet → add as "new"
    if prog.chosen_set_id:
        result = await db.execute(
            select(Word).where(Word.set_id == prog.chosen_set_id)
        )
        all_words = result.scalars().all()
        now = datetime.utcnow()
        for w in all_words:
            uw_result = await db.execute(
                select(UserWord).where(UserWord.word_id == w.id)
            )
            if uw_result.scalar_one_or_none() is None:
                db.add(UserWord(word_id=w.id, bucket="new", next_review_at=now))

    prog.onboarding_done = True
    await db.commit()
    return {"ok": True}


# ── Distractors ───────────────────────────────────────────────────────────────

@router.get("/distractors/{word_id}", response_model=list[DistractorOut])
async def get_distractors(
    word_id: int,
    db: AsyncSession = Depends(get_db),
    _user: str = Depends(get_current_user),
) -> list[DistractorOut]:
    word = await db.get(Word, word_id)
    if word is None:
        raise HTTPException(status_code=404, detail="Word not found")

    result = await db.execute(
        select(Word)
        .where(Word.set_id == word.set_id, Word.id != word_id)
        .order_by(func.random())
        .limit(3)
    )
    distractors = result.scalars().all()
    return [DistractorOut(id=d.id, translation_ru=d.translation_ru) for d in distractors]
