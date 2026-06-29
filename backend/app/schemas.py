from datetime import datetime, date
from typing import Optional
from pydantic import BaseModel


# ── Auth ──────────────────────────────────────────────────────────────────────

class LoginRequest(BaseModel):
    password: str


class TokenResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"


# ── WordSet ───────────────────────────────────────────────────────────────────

class WordSetOut(BaseModel):
    id: int
    name: str
    description: str
    level: str
    size: int
    emoji: str

    model_config = {"from_attributes": True}


# ── Word ──────────────────────────────────────────────────────────────────────

class WordOut(BaseModel):
    id: int
    word: str
    translation_ru: str
    part_of_speech: str
    cefr_level: str
    definition_en: str
    example_en: str
    set_id: int

    model_config = {"from_attributes": True}


class OnboardingWordOut(BaseModel):
    id: int
    word: str
    translation_ru: str
    part_of_speech: str
    cefr_level: str
    status: Optional[str] = None   # "known" | "unknown" | None

    model_config = {"from_attributes": True}


class MarkWordsRequest(BaseModel):
    word_ids_known: list[int] = []
    word_ids_unknown: list[int] = []


# ── Queue ─────────────────────────────────────────────────────────────────────

class QueueWordOut(BaseModel):
    id: int              # UserWord.id
    word_id: int
    word: str
    translation_ru: str
    definition_en: str
    example_en: str
    part_of_speech: str
    cefr_level: str
    exercise_type: str   # flashcard | multiple_choice | fill_blank
    bucket: str

    model_config = {"from_attributes": True}


class QueueResponse(BaseModel):
    new_words: list[QueueWordOut]
    review_words: list[QueueWordOut]
    daily_target: int
    daily_done: int
    progression_level: int


class MatchPairItem(BaseModel):
    user_word_id: int
    word_id: int
    word: str
    translation_ru: str


class MatchBatchResponse(BaseModel):
    pairs: list[MatchPairItem]


# ── Review ────────────────────────────────────────────────────────────────────

class ReviewSubmitRequest(BaseModel):
    user_word_id: int
    was_correct: bool
    exercise_type: str
    response_ms: int = 0


class ReviewSubmitResponse(BaseModel):
    new_bucket: str
    next_review_at: datetime
    is_mastered: bool
    day_completed: bool
    new_streak: int


# ── Stats ─────────────────────────────────────────────────────────────────────

class DayHistoryItem(BaseModel):
    date: str
    new_learned: int
    reviews: int
    completed: bool


class StatsResponse(BaseModel):
    total_words: int
    words_in_progress: int
    words_mastered: int
    words_known_preset: int
    current_streak: int
    longest_streak: int
    progression_level: int
    accuracy_7d: float
    reviews_today: int
    daily_target: int
    daily_done: int
    cefr_level: str
    cefr_next: str
    cefr_progress: float
    history: list[DayHistoryItem]


# ── Distractors ───────────────────────────────────────────────────────────────

class DistractorOut(BaseModel):
    id: int
    translation_ru: str

    model_config = {"from_attributes": True}


# ── Word List (for "Today's Words" section) ───────────────────────────────────

class WordListItem(BaseModel):
    user_word_id: int
    word_id: int
    word: str
    translation_ru: str
    part_of_speech: str
    cefr_level: str
    definition_en: str
    example_en: str
    bucket: str
    is_learned_today: bool   # had at least one correct review today
    total_correct: int
    total_reviews: int


class WordListResponse(BaseModel):
    words: list[WordListItem]
    date: str


# ── Word History (words learned by day) ──────────────────────────────────────

class WordHistoryDay(BaseModel):
    date: str
    words: list[WordListItem]
