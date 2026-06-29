import { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { QueueWord } from "../api/client";

interface FillBlankProps {
  word: QueueWord;
  onResult: (wasCorrect: boolean) => void;
}

export default function FillBlank({ word, onResult }: FillBlankProps) {
  const [input, setInput] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [isCorrect, setIsCorrect] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInput("");
    setSubmitted(false);
    setIsCorrect(false);
    setTimeout(() => inputRef.current?.focus(), 100);
  }, [word.id]);

  // Build sentence with blank
  const sentence = word.example_en
    ? word.example_en.replace(new RegExp(word.word, "i"), "_____")
    : `She _____ the situation carefully. (use: ${word.word})`;

  const handleSubmit = () => {
    if (!input.trim() || submitted) return;
    const correct = input.trim().toLowerCase() === word.word.toLowerCase();
    setIsCorrect(correct);
    setSubmitted(true);
    setTimeout(() => onResult(correct), 1500);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter") handleSubmit();
  };

  return (
    <div className="flex flex-col gap-6">
      {/* Sentence display */}
      <div className="glass-card rounded-2xl p-8 glow-card">
        <p className="text-slate-400 text-sm mb-4">Заполните пропуск:</p>
        <p className="text-xl text-white leading-relaxed font-medium">
          {sentence.split("_____").map((part, i, arr) => (
            <span key={i}>
              {part}
              {i < arr.length - 1 && (
                <span
                  className={`inline-block min-w-[100px] border-b-2 mx-1 text-center ${
                    submitted
                      ? isCorrect
                        ? "border-green-500 text-green-400"
                        : "border-red-500 text-red-400"
                      : "border-violet-500"
                  }`}
                >
                  {submitted ? word.word : ""}
                </span>
              )}
            </span>
          ))}
        </p>

        {/* Hint */}
        {word.definition_en && (
          <div className="mt-4 pt-4 border-t border-white/5">
            <p className="text-slate-400 text-sm">
              <span className="text-slate-500">Подсказка: </span>
              {word.definition_en}
            </p>
            <p className="text-slate-500 text-xs mt-1">
              {word.part_of_speech} • {word.cefr_level}
            </p>
          </div>
        )}
      </div>

      {/* Input */}
      <div className="flex flex-col gap-3">
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => !submitted && setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Введите слово..."
            disabled={submitted}
            className={`w-full px-5 py-4 rounded-2xl text-lg font-medium outline-none transition-all duration-200 ${
              submitted
                ? isCorrect
                  ? "bg-green-500/15 border border-green-500/40 text-green-300"
                  : "bg-red-500/15 border border-red-500/40 text-red-300"
                : "bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:border-violet-500/60 focus:bg-violet-500/5"
            }`}
          />
          {submitted && (
            <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xl">
              {isCorrect ? "✓" : "✗"}
            </span>
          )}
        </div>

        <AnimatePresence>
          {submitted && !isCorrect && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/20"
            >
              <p className="text-red-300 text-sm">
                Правильный ответ: <span className="font-bold text-red-200">{word.word}</span>
              </p>
              <p className="text-slate-400 text-xs mt-1">{word.translation_ru}</p>
            </motion.div>
          )}
          {submitted && isCorrect && (
            <motion.div
              initial={{ opacity: 0, y: -5 }}
              animate={{ opacity: 1, y: 0 }}
              className="px-4 py-3 rounded-xl bg-green-500/10 border border-green-500/20"
            >
              <p className="text-green-300 text-sm font-medium">Отлично! Правильно! 🎉</p>
            </motion.div>
          )}
        </AnimatePresence>

        {!submitted && (
          <button
            onClick={handleSubmit}
            disabled={!input.trim()}
            className="w-full py-4 rounded-2xl font-semibold text-lg transition-all duration-200 disabled:opacity-40 disabled:cursor-not-allowed gradient-bg text-white active:scale-[0.98]"
          >
            Проверить
          </button>
        )}
      </div>
    </div>
  );
}
