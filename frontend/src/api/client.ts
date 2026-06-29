const BASE = import.meta.env.VITE_API_URL || "";

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem("token");
  const res = await fetch(`${BASE}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  if (res.status === 401) {
    localStorage.removeItem("token");
    window.location.href = "/login";
    throw new Error("Unauthorized");
  }
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: "Unknown error" }));
    throw new Error(err.detail || `HTTP ${res.status}`);
  }
  return res.json();
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface WordSet {
  id: number;
  name: string;
  description: string;
  level: string;
  size: number;
  emoji: string;
}

export interface OnboardingWord {
  id: number;
  word: string;
  translation_ru: string;
  part_of_speech: string;
  cefr_level: string;
  status: "known" | "unknown" | null;
}

export interface OnboardingPage {
  words: OnboardingWord[];
  page: number;
  page_size: number;
  total: number;
  total_pages: number;
}

export interface QueueWord {
  id: number;
  word_id: number;
  word: string;
  translation_ru: string;
  definition_en: string;
  example_en: string;
  part_of_speech: string;
  cefr_level: string;
  exercise_type: "flashcard" | "multiple_choice" | "fill_blank" | "typing" | "match_pairs";
  bucket: string;
}

export interface QueueResponse {
  new_words: QueueWord[];
  review_words: QueueWord[];
  daily_target: number;
  daily_done: number;
  progression_level: number;
}

export interface ReviewResult {
  new_bucket: string;
  next_review_at: string;
  is_mastered: boolean;
  day_completed: boolean;
  new_streak: number;
}

export interface DayHistory {
  date: string;
  new_learned: number;
  reviews: number;
  completed: boolean;
}

export interface StatsResponse {
  total_words: number;
  words_in_progress: number;
  words_mastered: number;
  words_known_preset: number;
  current_streak: number;
  longest_streak: number;
  progression_level: number;
  accuracy_7d: number;
  reviews_today: number;
  daily_target: number;
  daily_done: number;
  cefr_level: string;
  cefr_next: string;
  cefr_progress: number;
  history: DayHistory[];
}

export interface Distractor {
  id: number;
  translation_ru: string;
}

export interface WordListItem {
  user_word_id: number;
  word_id: number;
  word: string;
  translation_ru: string;
  part_of_speech: string;
  cefr_level: string;
  definition_en: string;
  example_en: string;
  bucket: string;
  is_learned_today: boolean;
  total_correct: number;
  total_reviews: number;
}

export interface WordListResponse {
  words: WordListItem[];
  date: string;
}

export interface WordHistoryDay {
  date: string;
  words: WordListItem[];
}

export interface MatchPairItem {
  user_word_id: number;
  word_id: number;
  word: string;
  translation_ru: string;
}

export interface MatchBatchResponse {
  pairs: MatchPairItem[];
}

export const api = {
  login: (password: string) =>
    request<TokenResponse>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ password }),
    }),

  getSets: () => request<WordSet[]>("/api/words/sets"),

  chooseSet: (setId: number) =>
    request<{ ok: boolean; set_id: number }>(`/api/words/choose-set/${setId}`, {
      method: "POST",
    }),

  getOnboardingWords: (page: number) =>
    request<OnboardingPage>(`/api/words/onboarding?page=${page}`),

  markWords: (known: number[], unknown: number[]) =>
    request<{ ok: boolean; marked: number; total: number }>("/api/words/mark", {
      method: "POST",
      body: JSON.stringify({ word_ids_known: known, word_ids_unknown: unknown }),
    }),

  completeOnboarding: () =>
    request<{ ok: boolean }>("/api/words/complete-onboarding", { method: "POST" }),

  getQueue: () => request<QueueResponse>("/api/queue/today"),

  submitReview: (data: {
    user_word_id: number;
    was_correct: boolean;
    exercise_type: string;
    response_ms: number;
  }) => request<ReviewResult>("/api/review/submit", {
    method: "POST",
    body: JSON.stringify(data),
  }),

  getDistractors: (wordId: number) =>
    request<Distractor[]>(`/api/words/distractors/${wordId}`),

  getMatchBatch: () => request<MatchBatchResponse>("/api/queue/match-batch"),
  getTestWords: (count: number, mode: string) =>
    request<QueueWord[]>(`/api/test/words?count=${count}&mode=${mode}`),
  submitTestResults: (results: { user_word_id: number; was_correct: boolean; exercise_type: string; response_ms: number }[]) =>
    request<{ ok: boolean }>("/api/test/submit", { method: "POST", body: JSON.stringify({ results }) }),
  getTodayWords: () => request<WordListResponse>("/api/stats/words/today"),
  getWordHistory: () => request<WordHistoryDay[]>("/api/stats/words/history"),

  getStats: () => request<StatsResponse>("/api/stats"),
};
