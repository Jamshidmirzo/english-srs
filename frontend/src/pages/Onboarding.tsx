import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { api, WordSet, OnboardingWord } from "../api/client";

type Step = "choose-set" | "mark-words";

export default function Onboarding() {
  const [step, setStep] = useState<Step>("choose-set");
  const [sets, setSets] = useState<WordSet[]>([]);
  const [selectedSet, setSelectedSet] = useState<WordSet | null>(null);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [words, setWords] = useState<OnboardingWord[]>([]);
  const [knownIds, setKnownIds] = useState<Set<number>>(new Set());
  const [unknownIds, setUnknownIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api.getSets().then(setSets);
  }, []);

  const handleChooseSet = async (set: WordSet) => {
    setSelectedSet(set);
    await api.chooseSet(set.id);
    setStep("mark-words");
    loadPage(1);
  };

  const loadPage = async (p: number) => {
    setLoading(true);
    const data = await api.getOnboardingWords(p);
    setWords(data.words);
    setPage(data.page);
    setTotalPages(data.total_pages);
    setTotal(data.total);
    setLoading(false);
  };

  const toggleKnown = (id: number) => {
    setKnownIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        setUnknownIds((u) => {
          const un = new Set(u);
          un.delete(id);
          return un;
        });
      }
      return next;
    });
  };

  const toggleUnknown = (id: number) => {
    setUnknownIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
        setKnownIds((k) => {
          const kn = new Set(k);
          kn.delete(id);
          return kn;
        });
      }
      return next;
    });
  };

  const markAllKnown = () => {
    const ids = words.map((w) => w.id);
    setKnownIds((prev) => new Set([...prev, ...ids]));
    setUnknownIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.delete(id));
      return next;
    });
  };

  const markAllUnknown = () => {
    const ids = words.map((w) => w.id);
    setUnknownIds((prev) => new Set([...prev, ...ids]));
    setKnownIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.delete(id));
      return next;
    });
  };

  const handleNextPage = async () => {
    setSaving(true);
    const pageKnown = words.filter((w) => knownIds.has(w.id)).map((w) => w.id);
    const pageUnknown = words.filter((w) => unknownIds.has(w.id)).map((w) => w.id);
    if (pageKnown.length > 0 || pageUnknown.length > 0) {
      await api.markWords(pageKnown, pageUnknown);
    }
    setSaving(false);
    if (page < totalPages) {
      loadPage(page + 1);
    }
  };

  const handleFinish = async () => {
    setSaving(true);
    const pageKnown = words.filter((w) => knownIds.has(w.id)).map((w) => w.id);
    const pageUnknown = words.filter((w) => unknownIds.has(w.id)).map((w) => w.id);
    if (pageKnown.length > 0 || pageUnknown.length > 0) {
      await api.markWords(pageKnown, pageUnknown);
    }
    await api.completeOnboarding();
    setSaving(false);
    navigate("/");
  };

  const markedOnPage = words.filter((w) => knownIds.has(w.id) || unknownIds.has(w.id)).length;
  const totalKnown = knownIds.size;

  return (
    <div className="min-h-screen bg-navy-900 p-4">
      <div className="max-w-2xl mx-auto">
        {/* Header */}
        <div className="text-center mb-8 pt-6">
          <div className="text-5xl mb-4">
            {step === "choose-set" ? "📚" : "🎯"}
          </div>
          <h1 className="text-3xl font-black text-white mb-2">
            {step === "choose-set" ? "Выберите набор слов" : "Отметьте знакомые слова"}
          </h1>
          <p className="text-slate-400">
            {step === "choose-set"
              ? "Выберите подходящую коллекцию для вашего уровня"
              : `Страница ${page} из ${totalPages} • Отмечено знакомых: ${totalKnown}`}
          </p>
        </div>

        <AnimatePresence mode="wait">
          {step === "choose-set" && (
            <motion.div
              key="choose"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              className="grid gap-4"
            >
              {sets.map((set) => (
                <motion.button
                  key={set.id}
                  onClick={() => handleChooseSet(set)}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  className="glass-card rounded-2xl p-6 text-left transition-all duration-200 hover:border-violet-500/40"
                >
                  <div className="flex items-start gap-4">
                    <span className="text-4xl">{set.emoji}</span>
                    <div className="flex-1">
                      <div className="flex items-center gap-3 mb-1">
                        <h3 className="text-lg font-bold text-white">{set.name}</h3>
                        <span className="text-xs px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 font-medium">
                          {set.level}
                        </span>
                      </div>
                      <p className="text-slate-400 text-sm mb-3">{set.description}</p>
                      <p className="text-slate-500 text-xs">{set.size} слов</p>
                    </div>
                    <span className="text-slate-500 text-xl mt-1">→</span>
                  </div>
                </motion.button>
              ))}
            </motion.div>
          )}

          {step === "mark-words" && (
            <motion.div
              key="mark"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
            >
              {/* Progress bar */}
              <div className="mb-6">
                <div className="flex justify-between text-xs text-slate-500 mb-2">
                  <span>Прогресс разметки</span>
                  <span>{page * 30 > total ? total : page * 30} / {total}</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{
                      width: `${(page / totalPages) * 100}%`,
                      background: "linear-gradient(90deg, #7c3aed, #06b6d4)",
                    }}
                  />
                </div>
              </div>

              {/* Quick actions */}
              <div className="flex gap-3 mb-4">
                <button
                  onClick={markAllKnown}
                  className="flex-1 py-2 text-sm rounded-xl font-medium transition-all duration-200"
                  style={{
                    background: "rgba(34, 197, 94, 0.1)",
                    border: "1px solid rgba(34, 197, 94, 0.2)",
                    color: "#4ade80",
                  }}
                >
                  ✓ Все знаю
                </button>
                <button
                  onClick={markAllUnknown}
                  className="flex-1 py-2 text-sm rounded-xl font-medium transition-all duration-200"
                  style={{
                    background: "rgba(239, 68, 68, 0.1)",
                    border: "1px solid rgba(239, 68, 68, 0.2)",
                    color: "#f87171",
                  }}
                >
                  ✗ Все не знаю
                </button>
              </div>

              {loading ? (
                <div className="flex items-center justify-center h-40">
                  <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
                </div>
              ) : (
                <div className="space-y-2 mb-6">
                  {words.map((word) => {
                    const isKnown = knownIds.has(word.id);
                    const isUnknown = unknownIds.has(word.id);
                    return (
                      <div
                        key={word.id}
                        className="glass-card rounded-xl p-4 flex items-center justify-between gap-4"
                        style={{
                          borderColor: isKnown
                            ? "rgba(34,197,94,0.3)"
                            : isUnknown
                            ? "rgba(239,68,68,0.3)"
                            : "rgba(255,255,255,0.08)",
                          background: isKnown
                            ? "rgba(34,197,94,0.05)"
                            : isUnknown
                            ? "rgba(239,68,68,0.05)"
                            : "rgba(255,255,255,0.04)",
                        }}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-white">{word.word}</span>
                            <span className="text-xs px-1.5 py-0.5 rounded bg-white/5 text-slate-500">
                              {word.cefr_level}
                            </span>
                          </div>
                          <span className="text-slate-400 text-sm truncate block">
                            {word.translation_ru}
                          </span>
                        </div>
                        <div className="flex gap-2 flex-shrink-0">
                          <button
                            onClick={() => toggleUnknown(word.id)}
                            className={`w-9 h-9 rounded-xl font-bold text-sm transition-all ${
                              isUnknown
                                ? "bg-red-500/30 text-red-300 border border-red-500/40"
                                : "bg-white/5 text-slate-500 hover:text-red-400 hover:bg-red-500/10"
                            }`}
                          >
                            ✗
                          </button>
                          <button
                            onClick={() => toggleKnown(word.id)}
                            className={`w-9 h-9 rounded-xl font-bold text-sm transition-all ${
                              isKnown
                                ? "bg-green-500/30 text-green-300 border border-green-500/40"
                                : "bg-white/5 text-slate-500 hover:text-green-400 hover:bg-green-500/10"
                            }`}
                          >
                            ✓
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Navigation */}
              <div className="flex flex-col gap-3">
                {page < totalPages ? (
                  <button
                    onClick={handleNextPage}
                    disabled={saving}
                    className="w-full py-4 rounded-2xl font-bold text-white transition-all duration-200 gradient-bg"
                  >
                    {saving ? "Сохраняем..." : `Следующая страница (${page + 1}/${totalPages}) →`}
                  </button>
                ) : null}
                <button
                  onClick={handleFinish}
                  disabled={saving}
                  className="w-full py-4 rounded-2xl font-bold transition-all duration-200"
                  style={{
                    background: "rgba(255,255,255,0.05)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: "#94a3b8",
                  }}
                >
                  {saving ? "Сохраняем..." : "Пропустить остальные → Начать учить"}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
