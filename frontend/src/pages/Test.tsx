import { useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { api, QueueWord } from "../api/client";
import Layout from "../components/Layout";
import Flashcard from "../components/Flashcard";
import MultipleChoice from "../components/MultipleChoice";
import FillBlank from "../components/FillBlank";
import TypeWord from "../components/TypeWord";
import clsx from "clsx";

type Stage = "setup" | "running" | "results";

type Mode = { value: string; label: string; icon: string; desc: string };
const MODES: Mode[] = [
  { value: "all",      label: "Все слова",    icon: "📚", desc: "Всё что изучал" },
  { value: "learning", label: "В процессе",   icon: "📈", desc: "Слова в SRS" },
  { value: "known",    label: "Знакомые",     icon: "✅", desc: "Отметил 'знаю'" },
  { value: "mastered", label: "Усвоенные",    icon: "🏆", desc: "Финальный уровень" },
];

const COUNTS = [10, 20, 30, 50];

interface TestResult {
  word: QueueWord;
  wasCorrect: boolean;
  responseMs: number;
}

export default function Test() {
  const [stage, setStage] = useState<Stage>("setup");
  const [mode, setMode] = useState("all");
  const [count, setCount] = useState(20);
  const [words, setWords] = useState<QueueWord[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [results, setResults] = useState<TestResult[]>([]);
  const [showFeedback, setShowFeedback] = useState<"correct" | "wrong" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const startTimeRef = useRef(Date.now());
  const navigate = useNavigate();

  const startTest = async () => {
    try {
      const data = await api.getTestWords(count, mode);
      if (data.length === 0) {
        alert("Нет слов для этого режима. Сначала выучи несколько слов!");
        return;
      }
      setWords(data);
      setResults([]);
      setCurrentIndex(0);
      startTimeRef.current = Date.now();
      setStage("running");
    } catch { /* noop */ }
  };

  const handleAnswer = (wasCorrect: boolean) => {
    const word = words[currentIndex];
    const responseMs = Date.now() - startTimeRef.current;
    startTimeRef.current = Date.now();

    setShowFeedback(wasCorrect ? "correct" : "wrong");
    setResults((prev) => [...prev, { word, wasCorrect, responseMs }]);

    const delay = word.exercise_type === "flashcard" ? 0 : 500;
    setTimeout(() => {
      setShowFeedback(null);
      if (currentIndex + 1 >= words.length) {
        finishTest([...results, { word, wasCorrect, responseMs }]);
      } else {
        setCurrentIndex((i) => i + 1);
      }
    }, delay);
  };

  const finishTest = async (finalResults: TestResult[]) => {
    setStage("results");
    setSubmitting(true);
    try {
      await api.submitTestResults(
        finalResults.map((r) => ({
          user_word_id: r.word.id,
          was_correct: r.wasCorrect,
          exercise_type: r.word.exercise_type,
          response_ms: r.responseMs,
        }))
      );
    } catch { /* silent */ }
    setSubmitting(false);
  };

  const progress = words.length > 0 ? currentIndex / words.length : 0;
  const currentWord = words[currentIndex];

  const correctResults = results.filter((r) => r.wasCorrect);
  const wrongResults = results.filter((r) => !r.wasCorrect);
  const score = results.length > 0 ? Math.round((correctResults.length / results.length) * 100) : 0;

  const scoreColor =
    score >= 90 ? "text-green-400" :
    score >= 70 ? "text-cyan-400" :
    score >= 50 ? "text-yellow-400" : "text-red-400";

  const scoreEmoji =
    score >= 90 ? "🏆" :
    score >= 70 ? "⭐" :
    score >= 50 ? "💪" : "📖";

  return (
    <Layout>
      <AnimatePresence mode="wait">

        {/* ── SETUP ── */}
        {stage === "setup" && (
          <motion.div key="setup"
            initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20 }}
            className="space-y-7">
            <div>
              <h1 className="text-2xl font-black text-white">Тест</h1>
              <p className="text-slate-400 mt-1">Проверь свои знания по изученным словам</p>
            </div>

            {/* Mode */}
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-3">Какие слова тестировать</p>
              <div className="grid grid-cols-2 gap-2">
                {MODES.map((m) => (
                  <button key={m.value} onClick={() => setMode(m.value)}
                    className={clsx(
                      "p-4 rounded-2xl text-left transition-all duration-200",
                      mode === m.value
                        ? "ring-2 ring-violet-500"
                        : "hover:border-white/15"
                    )}
                    style={{
                      background: mode === m.value ? "rgba(139,92,246,0.15)" : "rgba(255,255,255,0.04)",
                      border: mode === m.value ? "1px solid rgba(139,92,246,0.4)" : "1px solid rgba(255,255,255,0.07)",
                    }}>
                    <div className="text-xl mb-1">{m.icon}</div>
                    <p className="font-bold text-white text-sm">{m.label}</p>
                    <p className="text-slate-500 text-xs mt-0.5">{m.desc}</p>
                  </button>
                ))}
              </div>
            </div>

            {/* Count */}
            <div>
              <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest mb-3">Количество вопросов</p>
              <div className="flex gap-2">
                {COUNTS.map((c) => (
                  <button key={c} onClick={() => setCount(c)}
                    className={clsx("flex-1 py-3 rounded-xl font-bold text-sm transition-all duration-200",
                      count === c ? "text-white" : "text-slate-500")}
                    style={{
                      background: count === c ? "rgba(139,92,246,0.25)" : "rgba(255,255,255,0.04)",
                      border: count === c ? "1px solid rgba(139,92,246,0.5)" : "1px solid rgba(255,255,255,0.07)",
                    }}>
                    {c}
                  </button>
                ))}
              </div>
            </div>

            <motion.button
              onClick={startTest}
              whileHover={{ scale: 1.01 }} whileTap={{ scale: 0.98 }}
              className="w-full py-5 rounded-2xl font-bold text-xl text-white"
              style={{
                background: "linear-gradient(135deg, #7c3aed, #06b6d4)",
                boxShadow: "0 0 40px rgba(139,92,246,0.3)",
              }}>
              Начать тест →
            </motion.button>
          </motion.div>
        )}

        {/* ── RUNNING ── */}
        {stage === "running" && currentWord && (
          <motion.div key="running"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            className="space-y-6">

            {/* Header */}
            <div className="flex items-center justify-between">
              <button onClick={() => setStage("setup")} className="text-slate-500 hover:text-slate-300 text-sm transition-colors">
                ✕ Выйти
              </button>
              <div className="text-sm font-medium text-slate-400">
                {currentIndex + 1} / {words.length}
              </div>
              <div className="text-sm font-medium text-green-400">
                {results.filter((r) => r.wasCorrect).length} ✓
              </div>
            </div>

            {/* Progress */}
            <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
              <motion.div className="h-full rounded-full"
                style={{ background: "linear-gradient(90deg, #7c3aed, #06b6d4)" }}
                animate={{ width: `${progress * 100}%` }}
                transition={{ duration: 0.4, ease: "easeOut" }} />
            </div>

            {/* Feedback flash */}
            <AnimatePresence>
              {showFeedback && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }}
                  className="fixed inset-0 pointer-events-none flex items-center justify-center z-50">
                  <div className={`text-9xl font-black ${showFeedback === "correct" ? "text-green-400" : "text-red-400"}`}>
                    {showFeedback === "correct" ? "✓" : "✗"}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Exercise */}
            <AnimatePresence mode="wait">
              <motion.div key={`${currentWord.word_id}-${currentIndex}`}
                initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }}
                transition={{ duration: 0.22 }}>
                {currentWord.exercise_type === "flashcard" && <Flashcard word={currentWord} onResult={handleAnswer} />}
                {currentWord.exercise_type === "multiple_choice" && <MultipleChoice word={currentWord} onResult={handleAnswer} />}
                {currentWord.exercise_type === "fill_blank" && <FillBlank word={currentWord} onResult={handleAnswer} />}
                {currentWord.exercise_type === "typing" && <TypeWord word={currentWord} onResult={handleAnswer} />}
              </motion.div>
            </AnimatePresence>
          </motion.div>
        )}

        {/* ── RESULTS ── */}
        {stage === "results" && (
          <motion.div key="results"
            initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
            className="space-y-6">

            {/* Score card */}
            <div className="text-center py-6">
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 20, delay: 0.1 }}
                className="text-7xl mb-4">{scoreEmoji}</motion.div>
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.3 }}
                className={`text-6xl font-black mb-1 ${scoreColor}`}>
                {score}%
              </motion.p>
              <p className="text-slate-400">
                {correctResults.length} правильно из {results.length}
              </p>
            </div>

            {/* Stats row */}
            <div className="grid grid-cols-3 gap-3">
              <div className="glass-card rounded-2xl p-4 text-center">
                <p className="text-2xl font-black text-green-400">{correctResults.length}</p>
                <p className="text-slate-500 text-xs mt-1">правильно</p>
              </div>
              <div className="glass-card rounded-2xl p-4 text-center">
                <p className="text-2xl font-black text-red-400">{wrongResults.length}</p>
                <p className="text-slate-500 text-xs mt-1">ошибок</p>
              </div>
              <div className="glass-card rounded-2xl p-4 text-center">
                <p className="text-2xl font-black text-white">{results.length}</p>
                <p className="text-slate-500 text-xs mt-1">вопросов</p>
              </div>
            </div>

            {/* Wrong answers — study these! */}
            {wrongResults.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-red-400 uppercase tracking-widest mb-3">
                  Повтори эти слова ({wrongResults.length})
                </p>
                <div className="space-y-2">
                  {wrongResults.map((r, i) => (
                    <motion.div key={r.word.word_id}
                      initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: i * 0.04 }}
                      className="flex items-center gap-3 p-3 rounded-xl"
                      style={{ background: "rgba(239,68,68,0.06)", border: "1px solid rgba(239,68,68,0.15)" }}>
                      <span className="text-red-500 text-lg flex-shrink-0">✗</span>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-white">{r.word.word}</p>
                        <p className="text-slate-400 text-sm truncate">{r.word.translation_ru}</p>
                      </div>
                      <span className="text-xs text-slate-600 flex-shrink-0">{r.word.cefr_level}</span>
                    </motion.div>
                  ))}
                </div>
              </div>
            )}

            {/* Correct — quick list */}
            {correctResults.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-green-400 uppercase tracking-widest mb-3">
                  Знаешь ({correctResults.length})
                </p>
                <div className="flex flex-wrap gap-2">
                  {correctResults.map((r) => (
                    <span key={r.word.word_id}
                      className="text-sm px-3 py-1.5 rounded-xl font-medium text-green-300"
                      style={{ background: "rgba(34,197,94,0.1)", border: "1px solid rgba(34,197,94,0.2)" }}>
                      {r.word.word}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-col gap-3 pt-2">
              <button onClick={() => { setStage("setup"); setResults([]); }}
                className="w-full py-4 rounded-2xl font-bold text-white"
                style={{ background: "linear-gradient(135deg, #7c3aed, #06b6d4)", boxShadow: "0 0 30px rgba(139,92,246,0.25)" }}>
                Ещё раз
              </button>
              {wrongResults.length > 0 && (
                <button onClick={() => {
                  // Restart test with only the wrong words
                  const wrongWords = wrongResults.map((r) => r.word);
                  setWords(wrongWords);
                  setResults([]);
                  setCurrentIndex(0);
                  startTimeRef.current = Date.now();
                  setStage("running");
                }}
                  className="w-full py-4 rounded-2xl font-bold text-red-300"
                  style={{ background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.25)" }}>
                  Повторить ошибки ({wrongResults.length})
                </button>
              )}
              <button onClick={() => navigate("/")}
                className="w-full py-4 rounded-2xl font-bold glass-card text-slate-400">
                На главную
              </button>
            </div>
          </motion.div>
        )}

      </AnimatePresence>
    </Layout>
  );
}
