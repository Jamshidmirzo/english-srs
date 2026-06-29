import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { QueueWord } from "../api/client";

interface TypeWordProps {
  word: QueueWord;
  onResult: (wasCorrect: boolean) => void;
}

export default function TypeWord({ word, onResult }: TypeWordProps) {
  const [input, setInput] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [correct, setCorrect] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInput("");
    setSubmitted(false);
    setCorrect(false);
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [word.id]);

  const normalize = (s: string) => s.trim().toLowerCase().replace(/[^a-z]/g, "");

  const handleSubmit = () => {
    if (!input.trim() || submitted) return;
    const isCorrect = normalize(input) === normalize(word.word);
    setCorrect(isCorrect);
    setSubmitted(true);
    setTimeout(() => onResult(isCorrect), 1200);
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSubmit();
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Prompt */}
      <div
        className="rounded-2xl p-8 text-center"
        style={{
          background: "rgba(139,92,246,0.08)",
          border: "1px solid rgba(139,92,246,0.2)",
        }}
      >
        <p className="text-slate-400 text-xs font-medium uppercase tracking-widest mb-4">
          Напиши слово по-английски
        </p>
        <p className="text-4xl font-black text-white mb-3">{word.translation_ru}</p>
        {word.definition_en && (
          <p className="text-slate-400 text-sm italic mt-3">{word.definition_en}</p>
        )}
        {word.example_en && !submitted && (
          <p className="text-slate-500 text-xs mt-3 px-4 border-l-2 border-violet-500/30 pl-3 text-left">
            "{word.example_en.replace(new RegExp(word.word, "gi"), "_____")}"
          </p>
        )}
      </div>

      {/* Input */}
      <div className="relative">
        <input
          ref={inputRef}
          type="text"
          value={input}
          onChange={(e) => !submitted && setInput(e.target.value)}
          onKeyDown={handleKey}
          placeholder="Type the English word..."
          className="w-full px-5 py-4 rounded-2xl text-xl font-semibold text-white outline-none transition-all duration-200"
          style={{
            background: submitted
              ? correct
                ? "rgba(34,197,94,0.1)"
                : "rgba(239,68,68,0.1)"
              : "rgba(255,255,255,0.05)",
            border: submitted
              ? correct
                ? "1px solid rgba(34,197,94,0.4)"
                : "1px solid rgba(239,68,68,0.4)"
              : "1px solid rgba(255,255,255,0.1)",
            caretColor: "#7c3aed",
          }}
          disabled={submitted}
          autoComplete="off"
          spellCheck={false}
        />

        <AnimatePresence>
          {submitted && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-2xl"
            >
              {correct ? "✓" : "✗"}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Feedback */}
      <AnimatePresence>
        {submitted && !correct && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center"
          >
            <p className="text-slate-400 text-sm">Правильный ответ:</p>
            <p className="text-2xl font-bold text-white mt-1">{word.word}</p>
          </motion.div>
        )}
        {submitted && correct && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center"
          >
            <p className="text-green-400 font-semibold">Отлично! 🎉</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Submit button */}
      {!submitted && (
        <button
          onClick={handleSubmit}
          disabled={!input.trim()}
          className="w-full py-4 rounded-2xl font-bold text-lg text-white transition-all duration-200 active:scale-95 disabled:opacity-30"
          style={{
            background: "linear-gradient(135deg, #7c3aed, #06b6d4)",
            boxShadow: input.trim() ? "0 0 30px rgba(139,92,246,0.3)" : "none",
          }}
        >
          Проверить →
        </button>
      )}
    </div>
  );
}
