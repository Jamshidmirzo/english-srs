from datetime import datetime, timedelta, date


BUCKET_INTERVALS: dict[str, int] = {
    "new": 0,
    "learning_1d": 1,
    "learning_3d": 3,
    "learning_7d": 7,
    "learning_14d": 14,
    "learning_30d": 30,
    "known": 14,
    "mastered": 60,
}

BUCKET_PROGRESSION = [
    "new",
    "learning_1d",
    "learning_3d",
    "learning_7d",
    "learning_14d",
    "learning_30d",
    "mastered",
]


def compute_next_bucket(
    current_bucket: str, was_correct: bool, is_known_preset: bool = False
) -> str:
    """Compute next SRS bucket after a review."""
    if was_correct:
        if current_bucket == "known":
            return "known"  # stays fixed — known-preset words never "graduate" to mastered
        if current_bucket in BUCKET_PROGRESSION:
            idx = BUCKET_PROGRESSION.index(current_bucket)
        else:
            idx = 0
        next_idx = min(idx + 1, len(BUCKET_PROGRESSION) - 1)
        return BUCKET_PROGRESSION[next_idx]
    else:
        # Wrong answer — move backwards
        if current_bucket == "known":
            return "learning_3d"
        if current_bucket in ("learning_30d", "mastered"):
            return "learning_7d"
        if current_bucket == "learning_14d":
            return "learning_3d"
        return "learning_1d"


def next_review_datetime(bucket: str) -> datetime:
    days = BUCKET_INTERVALS.get(bucket, 1)
    return datetime.utcnow() + timedelta(days=days)


def compute_daily_target(
    progression_level: int,
    last_completed_day: date | None,
    today: date,
) -> tuple[int, int]:
    """Returns (new_progression_level, new_words_target_today)."""
    if last_completed_day is None:
        return progression_level, progression_level
    missed = (today - last_completed_day).days - 1
    if missed <= 1:
        return progression_level, progression_level
    rollback = min(missed - 1, 5)
    new_level = max(1, progression_level - rollback)
    return new_level, new_level


# CEFR thresholds (mastered count)
CEFR_THRESHOLDS: list[tuple[str, int]] = [
    ("A1", 0),
    ("A2", 50),
    ("B1", 150),
    ("B2", 400),
    ("C1", 800),
    ("C2", 1500),
]


def compute_cefr(mastered: int) -> tuple[str, str, float]:
    """Returns (current_level, next_level, progress_0_to_1)."""
    current = "A1"
    current_threshold = 0
    next_level = "A2"
    next_threshold = 50

    for i, (level, threshold) in enumerate(CEFR_THRESHOLDS):
        if mastered >= threshold:
            current = level
            current_threshold = threshold
            if i + 1 < len(CEFR_THRESHOLDS):
                next_level, next_threshold = CEFR_THRESHOLDS[i + 1]
            else:
                next_level = "C2"
                next_threshold = current_threshold
        else:
            break

    if next_threshold == current_threshold:
        return current, next_level, 1.0

    progress = (mastered - current_threshold) / (next_threshold - current_threshold)
    return current, next_level, min(max(progress, 0.0), 1.0)
