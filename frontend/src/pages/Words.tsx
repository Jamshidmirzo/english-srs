import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { api, WordListItem, WordListResponse, WordHistoryDay } from "../api/client";
import Layout from "../components/Layout";
import SingleWordPractice from "../components/SingleWordPractice";
import clsx from "clsx";

type Tab = "today" | "history" | "all";

const BUCKET_LABEL: Record<string, string> = {
  new: "Новое",
  learning_1d: "1 день",
  learning_3d: "3 дня",
  learning_7d: "7 дней",
  learning_14d: "14 дней",
  learning_30d: "30 дней",
  known: "Знал",
  mastered: "Усвоено",
};

const BUCKET_COLOR: Record<string, string> = {
  new: "text-slate-400 bg-slate-500/20",
  learning_1d: "text-orange-400 bg-orange-500/20",
  learning_3d: "text-yellow-400 bg-yellow-500/20",
  learning_7d: "text-cyan-400 bg-cyan-500/20",
  learning_14d: "text-blue-400 bg-blue-500/20",
  learning_30d: "text-violet-400 bg-violet-500/20",
  known: "text-emerald-400 bg-emerald-500/20",
  mastered: "text-green-400 bg-green-500/20",
};

const POS_COLOR: Record<string, string> = {
  noun: "text-blue-300 bg-blue-500/15",
  verb: "text-green-300 bg-green-500/15",
  adj: "text-purple-300 bg-purple-500/15",
  adv: "text-orange-300 bg-orange-500/15",
};

function WordCard({ item, expandedId, onToggle, onTrain }: {
  item: WordListItem;
  expandedId: number | null;
  onToggle: (id: number) => void;
  onTrain: (item: WordListItem) => void;
}) {
  const isExpanded = expandedId === item.word_id;
  const accuracy = item.total_reviews > 0
    ? Math.round((item.total_correct / item.total_reviews) * 100)
    : null;

  return (
    <motion.div
      layout
      className="glass-card rounded-2xl overflow-hidden cursor-pointer"
      onClick={() => onToggle(item.word_id)}
      style={{ border: item.is_learned_today ? "1px solid rgba(34,197,94,0.3)" : "1px solid rgba(255,255,255,0.06)" }}
    >
      <div className="flex items-center gap-3 p-4">
        {/* Check */}
        <div className={clsx(
          "w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0 text-xs",
          item.is_learned_today ? "bg-green-500/20 text-green-400" : "bg-white/5 text-slate-600"
        )}>
          {item.is_learned_today ? "✓" : "○"}
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-white">{item.word}</span>
            <span className={clsx("text-xs px-2 py-0.5 rounded-full", POS_COLOR[item.part_of_speech] || "text-slate-400 bg-slate-500/15")}>
              {item.part_of_speech}
            </span>
            <span className="text-xs text-slate-500">{item.cefr_level}</span>
          </div>
          <p className="text-slate-400 text-sm mt-0.5 truncate">{item.translation_ru}</p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className={clsx("text-xs px-2 py-1 rounded-full font-medium", BUCKET_COLOR[item.bucket] || "text-slate-400 bg-slate-500/20")}>
            {BUCKET_LABEL[item.bucket] || item.bucket}
          </span>
          <motion.span
            animate={{ rotate: isExpanded ? 180 : 0 }}
            className="text-slate-500 text-xs"
          >▼</motion.span>
        </div>
      </div>

      <AnimatePresence>
        {isExpanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 pb-4 space-y-3 border-t border-white/5 pt-3">
              {item.definition_en && (
                <div>
                  <p className="text-xs text-slate-500 font-medium uppercase tracking-wide mb-1">Определение</p>
                  <p className="text-slate-300 text-sm italic">{item.definition_en}</p>
                </div>
              )}
              {item.example_en && (
                <div>
                  <p className="text-xs text-slate-500 font-medium uppercase tracking-wide mb-1">Пример</p>
                  <p className="text-slate-400 text-sm border-l-2 border-violet-500/40 pl-3">"{item.example_en}"</p>
                </div>
              )}
              {accuracy !== null && (
                <div className="flex items-center gap-4 text-xs text-slate-500">
                  <span>Повторений: {item.total_reviews}</span>
                  <span>Точность: {accuracy}%</span>
                </div>
              )}
              <button
                onClick={() => onTrain(item)}
                className="text-xs px-4 py-2 rounded-xl font-medium text-violet-300 transition-all duration-200"
                style={{ background: "rgba(139,92,246,0.15)", border: "1px solid rgba(139,92,246,0.25)" }}
              >
                Потренировать это слово →
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function Words() {
  const [tab, setTab] = useState<Tab>("today");
  const [todayData, setTodayData] = useState<WordListResponse | null>(null);
  const [historyData, setHistoryData] = useState<WordHistoryDay[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [practicingWord, setPracticingWord] = useState<WordListItem | null>(null);
  const navigate = useNavigate();

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    const [today, history] = await Promise.allSettled([
      api.getTodayWords(),
      api.getWordHistory(),
    ]);
    if (today.status === "fulfilled") setTodayData(today.value);
    if (history.status === "fulfilled") setHistoryData(history.value);
    setLoading(false);
  };

  const handleToggle = (id: number) => setExpandedId((prev) => prev === id ? null : id);

  const handleTrain = (item: WordListItem) => setPracticingWord(item);

  const todayWords = todayData?.words || [];
  const learnedToday = todayWords.filter((w) => w.is_learned_today);
  const toLearn = todayWords.filter((w) => !w.is_learned_today && w.bucket === "new");
  const toReview = todayWords.filter((w) => !w.is_learned_today && w.bucket !== "new");

  const tabs: { key: Tab; label: string; count?: number }[] = [
    { key: "today", label: "Сегодня", count: todayWords.length },
    { key: "history", label: "История", count: historyData.length > 0 ? historyData.length : undefined },
    { key: "all", label: "Все слова", count: todayWords.length },
  ];

  return (
    <Layout>
      <div className="space-y-5">
        {/* Header */}
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-black text-white">Слова</h1>
          <button
            onClick={() => navigate("/training")}
            className="px-4 py-2 rounded-xl font-bold text-sm text-white"
            style={{ background: "linear-gradient(135deg, #7c3aed, #06b6d4)" }}
          >
            Тренировка →
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 p-1 rounded-xl" style={{ background: "rgba(255,255,255,0.04)" }}>
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={clsx(
                "flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-all duration-200 flex items-center justify-center gap-1.5",
                tab === t.key ? "bg-violet-500/30 text-white" : "text-slate-500 hover:text-slate-300"
              )}
            >
              {t.label}
              {t.count !== undefined && (
                <span className={clsx("text-xs px-1.5 py-0.5 rounded-full",
                  tab === t.key ? "bg-violet-500/30 text-violet-300" : "bg-white/5 text-slate-600")}>
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>

        {loading && (
          <div className="flex items-center justify-center h-32">
            <div className="w-8 h-8 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
          </div>
        )}

        {/* TODAY tab */}
        {!loading && tab === "today" && (
          <div className="space-y-4">
            {/* Learned today */}
            {learnedToday.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-green-400 uppercase tracking-widest mb-3">
                  ✓ Выучено сегодня ({learnedToday.length})
                </p>
                <div className="space-y-2">
                  {learnedToday.map((w) => (
                    <WordCard key={w.word_id} item={w} expandedId={expandedId} onToggle={handleToggle} onTrain={handleTrain} />
                  ))}
                </div>
              </div>
            )}

            {/* New words to learn */}
            {toLearn.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-violet-400 uppercase tracking-widest mb-3">
                  Новые слова ({toLearn.length})
                </p>
                <div className="space-y-2">
                  {toLearn.map((w) => (
                    <WordCard key={w.word_id} item={w} expandedId={expandedId} onToggle={handleToggle} onTrain={handleTrain} />
                  ))}
                </div>
              </div>
            )}

            {/* Reviews */}
            {toReview.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-cyan-400 uppercase tracking-widest mb-3">
                  Повторения ({toReview.length})
                </p>
                <div className="space-y-2">
                  {toReview.map((w) => (
                    <WordCard key={w.word_id} item={w} expandedId={expandedId} onToggle={handleToggle} onTrain={handleTrain} />
                  ))}
                </div>
              </div>
            )}

            {todayWords.length === 0 && (
              <div className="text-center py-12 text-slate-500">
                <div className="text-4xl mb-3">📭</div>
                <p>Слов пока нет — начни тренировку!</p>
              </div>
            )}

            {/* Start training CTA */}
            {todayWords.length > 0 && (
              <button
                onClick={() => navigate("/training")}
                className="w-full py-4 rounded-2xl font-bold text-white mt-2"
                style={{ background: "linear-gradient(135deg, #7c3aed, #06b6d4)", boxShadow: "0 0 30px rgba(139,92,246,0.25)" }}
              >
                Начать тренировку →
              </button>
            )}
          </div>
        )}

        {/* HISTORY tab */}
        {!loading && tab === "history" && (
          <div className="space-y-5">
            {historyData.length === 0 && (
              <div className="text-center py-12 text-slate-500">
                <div className="text-4xl mb-3">📅</div>
                <p>История появится после первых тренировок</p>
              </div>
            )}
            {historyData.map((day) => (
              <div key={day.date}>
                <div className="flex items-center gap-3 mb-3">
                  <p className="text-xs font-semibold text-slate-400 uppercase tracking-widest">
                    {new Date(day.date + "T12:00:00").toLocaleDateString("ru", { day: "numeric", month: "long", weekday: "short" })}
                  </p>
                  <span className="text-xs text-violet-400 bg-violet-500/15 px-2 py-0.5 rounded-full">
                    {day.words.length} слов
                  </span>
                </div>
                <div className="space-y-2">
                  {day.words.map((w) => (
                    <WordCard key={w.word_id} item={w} expandedId={expandedId} onToggle={handleToggle} onTrain={handleTrain} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* ALL tab */}
        {!loading && tab === "all" && (
          <div className="space-y-2">
            {todayWords.length === 0 && (
              <div className="text-center py-12 text-slate-500">
                <div className="text-4xl mb-3">📚</div>
                <p>Добавь слова через тренировку</p>
              </div>
            )}
            {todayWords.map((w) => (
              <WordCard key={w.word_id} item={w} expandedId={expandedId} onToggle={handleToggle} onTrain={handleTrain} />
            ))}
          </div>
        )}
      </div>

      {/* Single word practice modal */}
      <AnimatePresence>
        {practicingWord && (
          <SingleWordPractice
            word={practicingWord}
            onClose={() => setPracticingWord(null)}
          />
        )}
      </AnimatePresence>
    </Layout>
  );
}
