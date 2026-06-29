import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { api, QueueWord, QueueResponse } from "../api/client";
import Layout from "../components/Layout";
import Flashcard from "../components/Flashcard";
import MultipleChoice from "../components/MultipleChoice";
import FillBlank from "../components/FillBlank";
import TypeWord from "../components/TypeWord";
import MatchPairs, { MatchPair } from "../components/MatchPairs";

type SessionState = "loading" | "mode-select" | "empty" | "training" | "match" | "done";
type TrainingMode = "mixed" | "flashcard" | "typing" | "multiple_choice" | "fill_blank" | "match_pairs";

interface SessionResult {
  total: number;
  correct: number;
  newLearned: number;
  dayCompleted: boolean;
  streak: number;
}

const MODE_LABELS: Record<TrainingMode, string> = {
  mixed: "Смешанный",
  flashcard: "Карточки",
  typing: "Написать слово",
  multiple_choice: "4 варианта",
  fill_blank: "Вставить слово",
  match_pairs: "Пары",
};

const MODE_ICONS: Record<TrainingMode, string> = {
  mixed: "🎲",
  flashcard: "🃏",
  typing: "⌨️",
  multiple_choice: "📋",
  fill_blank: "✏️",
  match_pairs: "🔗",
};

export default function Training() {
  const [sessionState, setSessionState] = useState<SessionState>("loading");
  const [mode, setMode] = useState<TrainingMode>("mixed");
  const [queue, setQueue] = useState<QueueWord[]>([]);
  const [matchPairs, setMatchPairs] = useState<MatchPair[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [result, setResult] = useState<SessionResult>({ total: 0, correct: 0, newLearned: 0, dayCompleted: false, streak: 0 });
  const [showFeedback, setShowFeedback] = useState<"correct" | "wrong" | null>(null);
  const startTimeRef = useRef<number>(Date.now());
  const navigate = useNavigate();

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setSessionState("loading");
    try {
      const data: QueueResponse = await api.getQueue();
      const all = [...data.new_words, ...data.review_words];
      setQueue(all);
      setCurrentIndex(0);
      setResult({ total: 0, correct: 0, newLearned: 0, dayCompleted: false, streak: 0 });
      setSessionState("mode-select");
    } catch (err: any) {
      if (err.message?.includes("Onboarding")) navigate("/onboarding");
      else setSessionState("empty");
    }
  };

  const startSession = async (selectedMode: TrainingMode) => {
    setMode(selectedMode);
    if (selectedMode === "match_pairs") {
      await loadMatchBatch();
    } else {
      if (queue.length === 0) { setSessionState("empty"); return; }
      const q = selectedMode === "mixed"
        ? queue
        : queue.map((w) => ({ ...w, exercise_type: selectedMode as any }));
      setQueue(q);
      setCurrentIndex(0);
      startTimeRef.current = Date.now();
      setSessionState("training");
    }
  };

  const loadMatchBatch = async () => {
    try {
      const data = await api.getMatchBatch();
      if (data.pairs.length < 2) { setSessionState("empty"); return; }
      setMatchPairs(data.pairs);
      setSessionState("match");
    } catch { setSessionState("empty"); }
  };

  const handleResult = async (wasCorrect: boolean) => {
    const word = queue[currentIndex];
    const responseMs = Date.now() - startTimeRef.current;
    startTimeRef.current = Date.now();

    setShowFeedback(wasCorrect ? "correct" : "wrong");

    try {
      const reviewResult = await api.submitReview({
        user_word_id: word.id,
        was_correct: wasCorrect,
        exercise_type: word.exercise_type,
        response_ms: responseMs,
      });
      setResult((prev) => ({
        total: prev.total + 1,
        correct: prev.correct + (wasCorrect ? 1 : 0),
        newLearned: prev.newLearned + (word.bucket === "new" && wasCorrect ? 1 : 0),
        dayCompleted: prev.dayCompleted || reviewResult.day_completed,
        streak: reviewResult.new_streak,
      }));
    } catch { /* advance anyway */ }

    const delay = word.exercise_type === "flashcard" ? 0 : 350;
    setTimeout(() => {
      setShowFeedback(null);
      if (currentIndex + 1 >= queue.length) setSessionState("done");
      else setCurrentIndex((i) => i + 1);
    }, delay);
  };

  const handleMatchComplete = async (allCorrect: boolean) => {
    // Submit all matched pairs as correct
    await Promise.allSettled(
      matchPairs.map((p) =>
        api.submitReview({ user_word_id: p.user_word_id, was_correct: allCorrect, exercise_type: "match_pairs", response_ms: 0 })
      )
    );
    setResult((prev) => ({
      ...prev,
      total: prev.total + matchPairs.length,
      correct: prev.correct + (allCorrect ? matchPairs.length : matchPairs.length - 1),
    }));
    setSessionState("done");
  };

  const progress = queue.length > 0 ? currentIndex / queue.length : 0;
  const currentWord = queue[currentIndex];

  return (
    <Layout>
      <AnimatePresence mode="wait">

        {/* Loading */}
        {sessionState === "loading" && (
          <motion.div key="loading" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="flex items-center justify-center h-64">
            <div className="w-10 h-10 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
          </motion.div>
        )}

        {/* Mode select */}
        {sessionState === "mode-select" && (
          <motion.div key="mode-select" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="space-y-6">
            <div className="text-center">
              <h2 className="text-2xl font-black text-white">Выбери режим</h2>
              <p className="text-slate-400 mt-1">{queue.length} слов готово к тренировке</p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {(Object.keys(MODE_LABELS) as TrainingMode[]).map((m) => (
                <motion.button
                  key={m}
                  onClick={() => startSession(m)}
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.97 }}
                  className="glass-card rounded-2xl p-5 text-left transition-all duration-200 hover:border-violet-500/40"
                  style={{ border: "1px solid rgba(255,255,255,0.08)" }}
                >
                  <div className="text-2xl mb-2">{MODE_ICONS[m]}</div>
                  <p className="font-bold text-white text-sm">{MODE_LABELS[m]}</p>
                  {m === "mixed" && <p className="text-slate-500 text-xs mt-0.5">Все типы вперемешку</p>}
                  {m === "match_pairs" && <p className="text-slate-500 text-xs mt-0.5">Соедини слово с переводом</p>}
                  {m === "typing" && <p className="text-slate-500 text-xs mt-0.5">Напиши слово по переводу</p>}
                </motion.button>
              ))}
            </div>

            <button onClick={() => navigate("/")} className="w-full py-3 rounded-2xl text-slate-400 text-sm glass-card">
              ← Назад
            </button>
          </motion.div>
        )}

        {/* Empty */}
        {sessionState === "empty" && (
          <motion.div key="empty" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
            className="flex flex-col items-center justify-center h-64 text-center gap-6">
            <div className="text-6xl">🎉</div>
            <div>
              <h2 className="text-2xl font-bold text-white mb-2">Всё выучено!</h2>
              <p className="text-slate-400">Нет слов для тренировки. Возвращайся завтра!</p>
            </div>
            <button onClick={() => navigate("/")} className="gradient-bg px-8 py-3 rounded-2xl font-bold text-white">
              На главную
            </button>
          </motion.div>
        )}

        {/* Training */}
        {sessionState === "training" && currentWord && (
          <motion.div key="training" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
            {/* Progress bar */}
            <div>
              <div className="flex justify-between text-sm text-slate-400 mb-2">
                <span>{currentIndex + 1} / {queue.length}</span>
                <span className="flex items-center gap-2">
                  <span className="text-xs">{MODE_ICONS[mode]} {MODE_LABELS[mode]}</span>
                  <span className={currentWord.bucket === "new" ? "text-violet-400 font-medium" : "text-cyan-400 font-medium"}>
                    {currentWord.bucket === "new" ? "Новое" : "Повтор"}
                  </span>
                </span>
              </div>
              <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                <motion.div className="h-full rounded-full"
                  style={{ background: "linear-gradient(90deg, #7c3aed, #06b6d4)" }}
                  animate={{ width: `${progress * 100}%` }}
                  transition={{ duration: 0.4, ease: "easeOut" }} />
              </div>
            </div>

            {/* Feedback flash */}
            <AnimatePresence>
              {showFeedback && (
                <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
                  className="fixed inset-0 pointer-events-none flex items-center justify-center z-50">
                  <div className={`text-8xl ${showFeedback === "correct" ? "text-green-400" : "text-red-400"}`}>
                    {showFeedback === "correct" ? "✓" : "✗"}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Exercise */}
            <AnimatePresence mode="wait">
              <motion.div key={`${currentWord.id}-${currentWord.exercise_type}`}
                initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }}
                transition={{ duration: 0.22 }}>
                {currentWord.exercise_type === "flashcard" && <Flashcard word={currentWord} onResult={handleResult} />}
                {currentWord.exercise_type === "multiple_choice" && <MultipleChoice word={currentWord} onResult={handleResult} />}
                {currentWord.exercise_type === "fill_blank" && <FillBlank word={currentWord} onResult={handleResult} />}
                {currentWord.exercise_type === "typing" && <TypeWord word={currentWord} onResult={handleResult} />}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}

        {/* Match Pairs */}
        {sessionState === "match" && (
          <motion.div key="match" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-4">
            <div className="flex justify-between items-center">
              <h2 className="text-lg font-bold text-white">🔗 Пары</h2>
              <span className="text-slate-400 text-sm">{matchPairs.length} слов</span>
            </div>
            <MatchPairs pairs={matchPairs} onComplete={handleMatchComplete} />
          </motion.div>
        )}

        {/* Done */}
        {sessionState === "done" && (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            className="flex flex-col items-center text-center gap-8 py-8">
            <motion.div initial={{ scale: 0, rotate: -10 }} animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.2 }} className="text-8xl">
              {result.dayCompleted ? "🏆" : "⚡"}
            </motion.div>

            <div>
              <h2 className="text-3xl font-black text-white mb-2">
                {result.dayCompleted ? "День завершён!" : "Отличная работа!"}
              </h2>
              {result.dayCompleted && (
                <p className="text-violet-300 font-medium">🔥 Серия: {result.streak} дней</p>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4 w-full max-w-sm">
              <div className="glass-card rounded-2xl p-4">
                <p className="text-3xl font-black text-white">{result.total}</p>
                <p className="text-slate-500 text-xs mt-1">слов</p>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <p className="text-3xl font-black text-green-400">
                  {result.total > 0 ? Math.round((result.correct / result.total) * 100) : 0}%
                </p>
                <p className="text-slate-500 text-xs mt-1">точность</p>
              </div>
              <div className="glass-card rounded-2xl p-4">
                <p className="text-3xl font-black text-violet-400">{result.newLearned}</p>
                <p className="text-slate-500 text-xs mt-1">новых</p>
              </div>
            </div>

            <div className="flex flex-col gap-3 w-full max-w-sm">
              <button onClick={loadData} className="w-full py-4 rounded-2xl font-bold text-white gradient-bg">
                Ещё раз
              </button>
              <button onClick={() => navigate("/")} className="w-full py-4 rounded-2xl font-bold glass-card text-slate-300">
                На главную
              </button>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </Layout>
  );
}
