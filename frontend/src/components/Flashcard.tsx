import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { QueueWord } from "../api/client";

interface FlashcardProps {
  word: QueueWord;
  onResult: (wasCorrect: boolean) => void;
}

const posColors: Record<string, string> = {
  noun: "bg-blue-500/20 text-blue-300",
  verb: "bg-green-500/20 text-green-300",
  adj: "bg-purple-500/20 text-purple-300",
  adv: "bg-orange-500/20 text-orange-300",
  conj: "bg-pink-500/20 text-pink-300",
  word: "bg-slate-500/20 text-slate-300",
};

const cefrColors: Record<string, string> = {
  A1: "bg-emerald-500/20 text-emerald-300",
  A2: "bg-teal-500/20 text-teal-300",
  B1: "bg-cyan-500/20 text-cyan-300",
  B2: "bg-violet-500/20 text-violet-300",
  C1: "bg-purple-500/20 text-purple-300",
  C2: "bg-red-500/20 text-red-300",
};

export default function Flashcard({ word, onResult }: FlashcardProps) {
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setFlipped(false);
  }, [word.id]);

  return (
    <div className="flex flex-col items-center gap-6">
      {/* Card */}
      <div
        className="flashcard-container w-full cursor-pointer"
        style={{ height: "320px" }}
        onClick={() => !flipped && setFlipped(true)}
      >
        <div className={`flashcard-inner ${flipped ? "flipped" : ""}`}>
          {/* Front */}
          <div className="flashcard-face glass-card flex flex-col items-center justify-center p-8 glow-card">
            <div className="flex items-center gap-3 mb-8">
              <span className={`text-xs px-3 py-1 rounded-full font-medium ${posColors[word.part_of_speech] || posColors.word}`}>
                {word.part_of_speech}
              </span>
              <span className={`text-xs px-3 py-1 rounded-full font-medium ${cefrColors[word.cefr_level] || cefrColors.B1}`}>
                {word.cefr_level}
              </span>
            </div>
            <h2 className="text-5xl font-bold text-white mb-4 text-center tracking-tight">
              {word.word}
            </h2>
            <p className="text-slate-400 text-sm mt-4">Нажмите, чтобы увидеть перевод</p>
            <div className="mt-6 flex items-center gap-2 text-violet-400/60">
              <span className="text-2xl">↻</span>
            </div>
          </div>

          {/* Back */}
          <div className="flashcard-face flashcard-back glass-card flex flex-col items-center justify-center p-8"
            style={{ background: "rgba(124, 58, 237, 0.08)", border: "1px solid rgba(139, 92, 246, 0.2)" }}>
            <p className="text-4xl font-bold text-white mb-4 text-center">
              {word.translation_ru}
            </p>
            {word.definition_en && (
              <p className="text-slate-300 text-base text-center mb-3 italic">
                {word.definition_en}
              </p>
            )}
            {word.example_en && (
              <p className="text-slate-400 text-sm text-center px-4 border-l-2 border-violet-500/40 pl-3">
                "{word.example_en}"
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Buttons — only show after flip */}
      <AnimatePresence>
        {flipped && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="flex gap-4 w-full"
          >
            <button
              onClick={() => onResult(false)}
              className="flex-1 py-4 rounded-2xl text-lg font-semibold transition-all duration-200 active:scale-95"
              style={{
                background: "rgba(239, 68, 68, 0.15)",
                border: "1px solid rgba(239, 68, 68, 0.3)",
                color: "#f87171",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(239, 68, 68, 0.25)";
                e.currentTarget.style.boxShadow = "0 0 20px rgba(239, 68, 68, 0.2)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(239, 68, 68, 0.15)";
                e.currentTarget.style.boxShadow = "none";
              }}
            >
              ✗ Не знал
            </button>
            <button
              onClick={() => onResult(true)}
              className="flex-1 py-4 rounded-2xl text-lg font-semibold transition-all duration-200 active:scale-95"
              style={{
                background: "rgba(34, 197, 94, 0.15)",
                border: "1px solid rgba(34, 197, 94, 0.3)",
                color: "#4ade80",
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = "rgba(34, 197, 94, 0.25)";
                e.currentTarget.style.boxShadow = "0 0 20px rgba(34, 197, 94, 0.2)";
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = "rgba(34, 197, 94, 0.15)";
                e.currentTarget.style.boxShadow = "none";
              }}
            >
              ✓ Знал
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {!flipped && (
        <p className="text-slate-500 text-sm">Нажмите на карточку, чтобы перевернуть</p>
      )}
    </div>
  );
}
