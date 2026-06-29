import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";

export interface MatchPair {
  user_word_id: number;
  word_id: number;
  word: string;
  translation_ru: string;
}

interface MatchPairsProps {
  pairs: MatchPair[];
  onComplete: (allCorrect: boolean) => void;
}

type Selection = { type: "word" | "translation"; id: number } | null;

export default function MatchPairs({ pairs, onComplete }: MatchPairsProps) {
  const [selected, setSelected] = useState<Selection>(null);
  const [matched, setMatched] = useState<Set<number>>(new Set());
  const [wrong, setWrong] = useState<number[]>([]);
  const [errors, setErrors] = useState(0);

  // Shuffle translations order
  const [shuffledTranslations] = useState(() =>
    [...pairs].sort(() => Math.random() - 0.5)
  );

  useEffect(() => {
    if (matched.size === pairs.length && pairs.length > 0) {
      setTimeout(() => onComplete(errors === 0), 600);
    }
  }, [matched.size]);

  const handleWordClick = (pair: MatchPair) => {
    if (matched.has(pair.user_word_id)) return;

    if (selected?.type === "translation" && selected.id === pair.user_word_id) {
      // Match!
      setMatched((prev) => new Set([...prev, pair.user_word_id]));
      setSelected(null);
    } else if (selected?.type === "translation") {
      // Wrong pair
      setErrors((e) => e + 1);
      setWrong([selected.id, pair.user_word_id]);
      setTimeout(() => setWrong([]), 700);
      setSelected(null);
    } else {
      setSelected({ type: "word", id: pair.user_word_id });
    }
  };

  const handleTranslationClick = (pair: MatchPair) => {
    if (matched.has(pair.user_word_id)) return;

    if (selected?.type === "word" && selected.id === pair.user_word_id) {
      setMatched((prev) => new Set([...prev, pair.user_word_id]));
      setSelected(null);
    } else if (selected?.type === "word") {
      setErrors((e) => e + 1);
      setWrong([selected.id, pair.user_word_id]);
      setTimeout(() => setWrong([]), 700);
      setSelected(null);
    } else {
      setSelected({ type: "translation", id: pair.user_word_id });
    }
  };

  const isWordSelected = (id: number) => selected?.type === "word" && selected.id === id;
  const isTransSelected = (id: number) => selected?.type === "translation" && selected.id === id;
  const isWrong = (id: number) => wrong.includes(id);

  return (
    <div className="flex flex-col gap-4">
      <p className="text-slate-400 text-sm text-center font-medium">
        Соедини слово с переводом
        {errors > 0 && (
          <span className="text-red-400 ml-2">• {errors} ошибок</span>
        )}
      </p>

      <div className="grid grid-cols-2 gap-3">
        {/* English words */}
        <div className="flex flex-col gap-3">
          {pairs.map((pair) => {
            const done = matched.has(pair.user_word_id);
            const sel = isWordSelected(pair.user_word_id);
            const err = isWrong(pair.user_word_id);
            return (
              <motion.button
                key={`w-${pair.user_word_id}`}
                onClick={() => !done && handleWordClick(pair)}
                animate={err ? { x: [-8, 8, -6, 6, 0] } : {}}
                transition={{ duration: 0.35 }}
                className={clsx(
                  "py-3 px-4 rounded-xl text-left font-semibold text-sm transition-all duration-200",
                  done && "opacity-40 cursor-default",
                  sel && "ring-2 ring-violet-400",
                  err && "ring-2 ring-red-400"
                )}
                style={{
                  background: done
                    ? "rgba(34,197,94,0.15)"
                    : sel
                    ? "rgba(139,92,246,0.2)"
                    : "rgba(255,255,255,0.05)",
                  border: done
                    ? "1px solid rgba(34,197,94,0.3)"
                    : sel
                    ? "1px solid rgba(139,92,246,0.4)"
                    : "1px solid rgba(255,255,255,0.08)",
                  color: done ? "#4ade80" : "#f1f5f9",
                }}
              >
                {pair.word}
                {done && " ✓"}
              </motion.button>
            );
          })}
        </div>

        {/* Russian translations (shuffled) */}
        <div className="flex flex-col gap-3">
          {shuffledTranslations.map((pair) => {
            const done = matched.has(pair.user_word_id);
            const sel = isTransSelected(pair.user_word_id);
            const err = isWrong(pair.user_word_id);
            return (
              <motion.button
                key={`t-${pair.user_word_id}`}
                onClick={() => !done && handleTranslationClick(pair)}
                animate={err ? { x: [-8, 8, -6, 6, 0] } : {}}
                transition={{ duration: 0.35 }}
                className={clsx(
                  "py-3 px-4 rounded-xl text-left text-sm transition-all duration-200",
                  done && "opacity-40 cursor-default",
                  sel && "ring-2 ring-cyan-400",
                  err && "ring-2 ring-red-400"
                )}
                style={{
                  background: done
                    ? "rgba(34,197,94,0.15)"
                    : sel
                    ? "rgba(6,182,212,0.2)"
                    : "rgba(255,255,255,0.05)",
                  border: done
                    ? "1px solid rgba(34,197,94,0.3)"
                    : sel
                    ? "1px solid rgba(6,182,212,0.4)"
                    : "1px solid rgba(255,255,255,0.08)",
                  color: done ? "#4ade80" : "#cbd5e1",
                }}
              >
                {pair.translation_ru}
              </motion.button>
            );
          })}
        </div>
      </div>

      <AnimatePresence>
        {matched.size === pairs.length && pairs.length > 0 && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-4"
          >
            <p className="text-2xl font-bold text-white">
              {errors === 0 ? "Идеально! 🎯" : `Готово! ${errors} ошиб.`}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
