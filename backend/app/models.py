from datetime import datetime, date
from sqlalchemy import (
    Integer, String, Boolean, Date, DateTime, Float,
    ForeignKey, Index, UniqueConstraint, func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database import Base


class WordSet(Base):
    __tablename__ = "word_sets"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[str] = mapped_column(String(500), default="")
    level: Mapped[str] = mapped_column(String(10), default="B1")
    size: Mapped[int] = mapped_column(Integer, default=0)
    emoji: Mapped[str] = mapped_column(String(8), default="📚")

    words: Mapped[list["Word"]] = relationship("Word", back_populates="word_set")


class Word(Base):
    __tablename__ = "words"
    __table_args__ = (
        Index("ix_words_word", "word"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    word: Mapped[str] = mapped_column(String(120), unique=True, nullable=False)
    translation_ru: Mapped[str] = mapped_column(String(300), nullable=False)
    part_of_speech: Mapped[str] = mapped_column(String(20), default="word")
    cefr_level: Mapped[str] = mapped_column(String(5), default="B1")
    definition_en: Mapped[str] = mapped_column(String(500), default="")
    example_en: Mapped[str] = mapped_column(String(500), default="")
    set_id: Mapped[int] = mapped_column(Integer, ForeignKey("word_sets.id"), nullable=False)

    word_set: Mapped["WordSet"] = relationship("WordSet", back_populates="words")
    user_word: Mapped["UserWord"] = relationship("UserWord", back_populates="word", uselist=False)
    review_logs: Mapped[list["ReviewLog"]] = relationship("ReviewLog", back_populates="word")


class UserProgression(Base):
    __tablename__ = "user_progression"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    progression_level: Mapped[int] = mapped_column(Integer, default=1)
    last_completed_day: Mapped[date | None] = mapped_column(Date, nullable=True)
    current_streak: Mapped[int] = mapped_column(Integer, default=0)
    longest_streak: Mapped[int] = mapped_column(Integer, default=0)
    total_days_completed: Mapped[int] = mapped_column(Integer, default=0)
    mastered_count: Mapped[int] = mapped_column(Integer, default=0)
    onboarding_done: Mapped[bool] = mapped_column(Boolean, default=False)
    chosen_set_id: Mapped[int | None] = mapped_column(Integer, ForeignKey("word_sets.id"), nullable=True)
    timezone: Mapped[str] = mapped_column(String(50), default="Asia/Tashkent")


class UserWord(Base):
    __tablename__ = "user_words"
    __table_args__ = (
        UniqueConstraint("word_id", name="uq_user_words_word_id"),
        Index("ix_user_words_next_review", "next_review_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    word_id: Mapped[int] = mapped_column(Integer, ForeignKey("words.id"), nullable=False)
    bucket: Mapped[str] = mapped_column(String(20), default="new")
    is_known_preset: Mapped[bool] = mapped_column(Boolean, default=False)
    correct_streak: Mapped[int] = mapped_column(Integer, default=0)
    total_reviews: Mapped[int] = mapped_column(Integer, default=0)
    total_correct: Mapped[int] = mapped_column(Integer, default=0)
    next_review_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)
    last_reviewed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)

    word: Mapped["Word"] = relationship("Word", back_populates="user_word")


class ReviewLog(Base):
    __tablename__ = "review_logs"
    __table_args__ = (
        Index("ix_review_logs_created_at", "created_at"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    word_id: Mapped[int] = mapped_column(Integer, ForeignKey("words.id"), nullable=False)
    was_correct: Mapped[bool] = mapped_column(Boolean, nullable=False)
    exercise_type: Mapped[str] = mapped_column(String(30), nullable=False)
    response_ms: Mapped[int] = mapped_column(Integer, default=0)
    bucket_before: Mapped[str] = mapped_column(String(20), nullable=False)
    bucket_after: Mapped[str] = mapped_column(String(20), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=func.now())

    word: Mapped["Word"] = relationship("Word", back_populates="review_logs")


class DailyProgress(Base):
    __tablename__ = "daily_progress"
    __table_args__ = (
        UniqueConstraint("date", name="uq_daily_progress_date"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    date: Mapped[date] = mapped_column(Date, nullable=False)
    new_words_target: Mapped[int] = mapped_column(Integer, nullable=False)
    new_words_learned: Mapped[int] = mapped_column(Integer, default=0)
    reviews_completed: Mapped[int] = mapped_column(Integer, default=0)
    is_completed: Mapped[bool] = mapped_column(Boolean, default=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
