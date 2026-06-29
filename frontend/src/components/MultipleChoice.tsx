import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { QueueWord, Distractor, api } from "../api/client";
import clsx from "clsx";

interface MultipleChoiceProps {
  word: QueueWord;
  onResult: (wasCorrect: boolean) => void;
}

interface Option {
  id: number;
  text: string;
  isCorrect: boolean;
}

export default function MultipleChoice({ word, onResult }: MultipleChoiceProps) {
  const [options, setOptions] = useState<Option[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setSelected(null);
    setLoading(true);
    api.getDistractors(word.word_id).then((distractors: Distractor[]) => {
      const correctOption: Option = {
        id: word.word_id,
        text: word.translation_ru,
        isCorrect: true,
      };
      const wrongOptions: Option[] = distractors.slice(0, 3).map((d) => ({
        id: d.id,
        text: d.translation_ru,
        isCorrect: false,
      }));
      const all = [...wrongOptions, correctOption].sort(() => Math.random() - 0.5);
      setOptions(all);
      setLoading(false);
    });
  }, [word.id]);

  const handleSelect = (opt: Option) => {
    if (selected !== null) return;
    setSelected(opt.id);
    setTimeout(() => onResult(opt.isCorrect), 1200);
  };

  const getOptionStyle = (opt: Option) => {
    if (selected === null) {
      return "glass-card border-white/[0.08] text-slate-200 hover:border-violet-500/50 hover:bg-violet-500/10 cursor-pointer";
    }
    if (opt.isCorrect) {
      return "border-green-500/50 bg-green-500/15 text-green-300";
    }
    if (selected === opt.id && !opt.isCorrect) {
      return "border-red-500/50 bg-red-500/15 text-red-300";
    }
    return "glass-card border-white/[0.04] text-slate-500 opacity-50";
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Word display */}
      <div className="glass-card rounded-2xl p-8 text-center glow-card">
        <p className="text-slate-400 text-sm mb-2">Выберите перевод:</p>
        <h2 className="text-5xl font-bold text-white tracking-tight">{word.word}</h2>
        {word.definition_en && (
          <p className="text-slate-400 text-sm mt-4 italic">{word.definition_en}</p>
        )}
      </div>

      {/* Options */}
      <div className="grid grid-cols-1 gap-3">
        {options.map((opt, i) => (
          <motion.button
            key={opt.id}
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: i * 0.07 }}
            onClick={() => handleSelect(opt)}
            className={clsx(
              "w-full p-4 rounded-2xl border text-left font-medium transition-all duration-200",
              getOptionStyle(opt)
            )}
          >
            <span className="flex items-center gap-3">
              <span className="w-7 h-7 rounded-full bg-white/5 flex items-center justify-center text-sm text-slate-400 font-bold flex-shrink-0">
                {String.fromCharCode(65 + i)}
              </span>
              {opt.text}
              {selected !== null && opt.isCorrect && (
                <span className="ml-auto text-green-400">✓</span>
              )}
              {selected === opt.id && !opt.isCorrect && (
                <span className="ml-auto text-red-400">✗</span>
              )}
            </span>
          </motion.button>
        ))}
      </div>
    </div>
  );
}
