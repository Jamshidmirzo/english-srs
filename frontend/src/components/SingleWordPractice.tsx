import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { api, WordListItem } from "../api/client";
import Flashcard from "./Flashcard";
import MultipleChoice from "./MultipleChoice";
import FillBlank from "./FillBlank";
import TypeWord from "./TypeWord";

type ExerciseType = "flashcard" | "typing" | "multiple_choice" | "fill_blank";

const EXERCISES: { type: ExerciseType; icon: string; label: string }[] = [
  { type: "flashcard", icon: "🃏", label: "Карточка" },
  { type: "typing", icon: "⌨️", label: "Написать" },
  { type: "multiple_choice", icon: "📋", label: "4 варианта" },
  { type: "fill_blank", icon: "✏️", label: "Пропуск" },
];

interface Props {
  word: WordListItem;
  onClose: () => void;
}

export default function SingleWordPractice({ word, onClose }: Props) {
  const [exercise, setExercise] = useState<ExerciseType>("flashcard");
  const [lastResult, setLastResult] = useState<"correct" | "wrong" | null>(null);
  const [sessionCount, setSessionCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);

  // Build a QueueWord-compatible object from WordListItem
  const queueWord = {
    id: word.user_word_id,
    word_id: word.word_id,
    word: word.word,
    translation_ru: word.translation_ru,
    definition_en: word.definition_en,
    example_en: word.example_en,
    part_of_speech: word.part_of_speech,
    cefr_level: word.cefr_level,
    exercise_type: exercise,
    bucket: word.bucket,
  };

  const handleResult = async (wasCorrect: boolean) => {
    setLastResult(wasCorrect ? "correct" : "wrong");
    setSessionCount((n) => n + 1);
    if (wasCorrect) setCorrectCount((n) => n + 1);

    try {
      await api.submitReview({
        user_word_id: word.user_word_id,
        was_correct: wasCorrect,
        exercise_type: exercise,
        response_ms: 0,
      });
    } catch { /* silent */ }

    setTimeout(() => setLastResult(null), 600);
  };

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [onClose]);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-4"
        style={{ background: "rgba(0,0,0,0.7)", backdropFilter: "blur(8px)" }}
        onClick={onClose}
      >
        <motion.div
          initial={{ y: 60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 60, opacity: 0 }}
          transition={{ type: "spring", stiffness: 300, damping: 30 }}
          className="w-full max-w-md rounded-3xl overflow-hidden"
          style={{ background: "#0f1120", border: "1px solid rgba(255,255,255,0.08)" }}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between px-5 pt-5 pb-3"
            style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            <div>
              <h3 className="font-black text-white text-lg">{word.word}</h3>
              <p className="text-slate-500 text-sm">{word.translation_ru}</p>
            </div>
            <div className="flex items-center gap-3">
              {sessionCount > 0 && (
                <div className="text-sm font-medium">
                  <span className="text-green-400">{correctCount}</span>
                  <span className="text-slate-600">/{sessionCount}</span>
                </div>
              )}
              <button
                onClick={onClose}
                className="w-8 h-8 rounded-full flex items-center justify-center text-slate-400 hover:text-white transition-colors"
                style={{ background: "rgba(255,255,255,0.06)" }}
              >
                ✕
              </button>
            </div>
          </div>

          {/* Exercise type switcher */}
          <div className="flex gap-1 p-3" style={{ borderBottom: "1px solid rgba(255,255,255,0.06)" }}>
            {EXERCISES.map((ex) => (
              <button
                key={ex.type}
                onClick={() => setExercise(ex.type)}
                className="flex-1 py-2 rounded-xl text-xs font-medium transition-all duration-200"
                style={{
                  background: exercise === ex.type ? "rgba(139,92,246,0.25)" : "rgba(255,255,255,0.04)",
                  border: exercise === ex.type ? "1px solid rgba(139,92,246,0.4)" : "1px solid transparent",
                  color: exercise === ex.type ? "#c4b5fd" : "#64748b",
                }}
              >
                <span className="block text-base">{ex.icon}</span>
                {ex.label}
              </button>
            ))}
          </div>

          {/* Result flash */}
          <AnimatePresence>
            {lastResult && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 pointer-events-none flex items-center justify-center z-10 rounded-3xl"
                style={{ background: lastResult === "correct" ? "rgba(34,197,94,0.08)" : "rgba(239,68,68,0.08)" }}
              >
                <span className="text-6xl">{lastResult === "correct" ? "✓" : "✗"}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Exercise area */}
          <div className="p-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={exercise}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.18 }}
              >
                {exercise === "flashcard" && <Flashcard word={queueWord} onResult={handleResult} />}
                {exercise === "multiple_choice" && <MultipleChoice word={queueWord} onResult={handleResult} />}
                {exercise === "fill_blank" && <FillBlank word={queueWord} onResult={handleResult} />}
                {exercise === "typing" && <TypeWord word={queueWord} onResult={handleResult} />}
              </motion.div>
            </AnimatePresence>
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
