import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { api, StatsResponse } from "../api/client";
import Layout from "../components/Layout";
import ProgressRing from "../components/ProgressRing";

const BUCKET_LABELS: Record<string, string> = {
  new: "Новые",
  learning_1d: "1 день",
  learning_3d: "3 дня",
  learning_7d: "7 дней",
  learning_14d: "14 дней",
  learning_30d: "30 дней",
  known: "Знаю",
  mastered: "Усвоены",
};

const BUCKET_COLORS: Record<string, string> = {
  new: "#94a3b8",
  learning_1d: "#60a5fa",
  learning_3d: "#34d399",
  learning_7d: "#a78bfa",
  learning_14d: "#f472b6",
  learning_30d: "#fb923c",
  known: "#22d3ee",
  mastered: "#facc15",
};

const CEFR_LEVELS = ["A1", "A2", "B1", "B2", "C1", "C2"];

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
};

export default function Stats() {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.getStats().then((s) => {
      setStats(s);
      setLoading(false);
    });
  }, []);

  if (loading) {
    return (
      <Layout>
        <div className="flex items-center justify-center h-64">
          <div className="w-10 h-10 rounded-full border-2 border-violet-500 border-t-transparent animate-spin" />
        </div>
      </Layout>
    );
  }

  if (!stats) {
    return (
      <Layout>
        <p className="text-slate-400 text-center mt-20">Нет данных</p>
      </Layout>
    );
  }

  const s = stats;
  const maxAccuracy = Math.max(...s.history.map((d) => d.reviews || 0), 1);

  // Calendar last 30 days
  const calendar = s.history;

  const cefrIndex = CEFR_LEVELS.indexOf(s.cefr_level);

  return (
    <Layout>
      <motion.div
        initial="initial"
        animate="animate"
        transition={{ staggerChildren: 0.06 }}
        className="space-y-6"
      >
        {/* Title */}
        <motion.h1 variants={fadeUp} className="text-3xl font-black text-white">
          Статистика
        </motion.h1>

        {/* CEFR level - hero */}
        <motion.div
          variants={fadeUp}
          className="glass-card rounded-3xl p-8 text-center glow-card"
          style={{ boxShadow: "0 0 60px rgba(139,92,246,0.15)" }}
        >
          <p className="text-slate-400 text-sm mb-4">Ваш текущий уровень</p>
          <div className="text-7xl font-black gradient-text mb-2">{s.cefr_level}</div>
          <p className="text-slate-400 text-sm mb-6">
            До уровня {s.cefr_next}: {Math.round(s.cefr_progress * 100)}%
          </p>

          {/* CEFR progress bar */}
          <div className="flex items-center gap-2 mb-4">
            {CEFR_LEVELS.map((level, i) => (
              <div key={level} className="flex-1 flex flex-col items-center gap-1">
                <div
                  className={`h-2 w-full rounded-full transition-all duration-700 ${
                    i < cefrIndex
                      ? "bg-violet-500"
                      : i === cefrIndex
                      ? ""
                      : "bg-white/10"
                  }`}
                  style={
                    i === cefrIndex
                      ? {
                          background: `linear-gradient(90deg, #7c3aed ${s.cefr_progress * 100}%, rgba(255,255,255,0.1) ${s.cefr_progress * 100}%)`,
                        }
                      : {}
                  }
                />
                <span className={`text-xs ${i <= cefrIndex ? "text-violet-400" : "text-slate-600"}`}>
                  {level}
                </span>
              </div>
            ))}
          </div>

          <p className="text-slate-500 text-xs">{s.words_mastered} усвоено из ~1500 для C1</p>
        </motion.div>

        {/* Key numbers */}
        <motion.div variants={fadeUp} className="grid grid-cols-2 gap-4">
          <div className="glass-card rounded-2xl p-5 text-center">
            <ProgressRing
              progress={s.daily_target > 0 ? s.daily_done / s.daily_target : 0}
              size={80}
              strokeWidth={6}
            >
              <span className="text-base font-bold text-white">{s.daily_done}</span>
            </ProgressRing>
            <p className="text-slate-400 text-sm mt-3">Сегодня / {s.daily_target}</p>
            <p className="text-slate-500 text-xs">новых слов</p>
          </div>

          <div className="glass-card rounded-2xl p-5 text-center">
            <div className="text-5xl font-black text-white mb-1">
              {Math.round(s.accuracy_7d * 100)}%
            </div>
            <p className="text-slate-400 text-sm">Точность</p>
            <p className="text-slate-500 text-xs">за 7 дней</p>
          </div>

          <div className="glass-card rounded-2xl p-5 text-center">
            <div className="flex items-center justify-center gap-2 mb-1">
              <span className="text-3xl">🔥</span>
              <span className="text-4xl font-black text-white">{s.current_streak}</span>
            </div>
            <p className="text-slate-400 text-sm">Текущая серия</p>
            <p className="text-slate-500 text-xs">рекорд {s.longest_streak} дней</p>
          </div>

          <div className="glass-card rounded-2xl p-5 text-center">
            <div className="text-4xl font-black text-white mb-1">{s.reviews_today}</div>
            <p className="text-slate-400 text-sm">Повторений</p>
            <p className="text-slate-500 text-xs">сегодня</p>
          </div>
        </motion.div>

        {/* Word counts */}
        <motion.div variants={fadeUp} className="glass-card rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Слова по статусу</h3>
          <div className="space-y-3">
            {[
              { label: "Усвоено", value: s.words_mastered, total: s.total_words, color: "#facc15" },
              { label: "В процессе", value: s.words_in_progress, total: s.total_words, color: "#a78bfa" },
              { label: "Знаю (пресет)", value: s.words_known_preset, total: s.total_words, color: "#22d3ee" },
            ].map(({ label, value, total, color }) => (
              <div key={label}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-300">{label}</span>
                  <span className="text-slate-400">{value}</span>
                </div>
                <div className="h-2 rounded-full bg-white/5 overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-700"
                    style={{
                      width: total > 0 ? `${(value / total) * 100}%` : "0%",
                      background: color,
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </motion.div>

        {/* 7-day activity chart */}
        <motion.div variants={fadeUp} className="glass-card rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Активность за 30 дней</h3>
          <div className="flex items-end gap-1 h-20">
            {calendar.map((day, i) => {
              const height = day.reviews > 0
                ? Math.max(8, (day.reviews / maxAccuracy) * 80)
                : 3;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1" title={`${day.date}: ${day.reviews} повторений`}>
                  <div
                    className="w-full rounded-sm transition-all duration-300"
                    style={{
                      height: `${height}px`,
                      background: day.completed
                        ? "linear-gradient(135deg, #7c3aed, #06b6d4)"
                        : day.reviews > 0
                        ? "rgba(139,92,246,0.4)"
                        : "rgba(255,255,255,0.04)",
                    }}
                  />
                </div>
              );
            })}
          </div>
          <div className="flex justify-between text-xs text-slate-600 mt-2">
            <span>30 дней назад</span>
            <span>Сегодня</span>
          </div>
        </motion.div>

        {/* Calendar grid */}
        <motion.div variants={fadeUp} className="glass-card rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Календарь</h3>
          <div className="grid grid-cols-7 gap-1.5">
            {["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"].map((d) => (
              <div key={d} className="text-center text-xs text-slate-600">{d}</div>
            ))}
            {/* Offset for first day of last 30-day block */}
            {calendar.slice(-28).map((day, i) => (
              <div
                key={i}
                title={`${day.date}: ${day.new_learned} новых, ${day.reviews} повторений`}
                className="aspect-square rounded-lg flex items-center justify-center"
                style={{
                  background: day.completed
                    ? "linear-gradient(135deg, #7c3aed, #06b6d4)"
                    : day.new_learned > 0
                    ? "rgba(139,92,246,0.25)"
                    : "rgba(255,255,255,0.03)",
                  border: "1px solid rgba(255,255,255,0.04)",
                }}
              >
                {day.completed && (
                  <span className="text-white text-xs">✓</span>
                )}
              </div>
            ))}
          </div>
          <div className="flex items-center gap-4 mt-4 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm" style={{ background: "linear-gradient(135deg, #7c3aed, #06b6d4)" }} />
              Цель выполнена
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 h-3 rounded-sm" style={{ background: "rgba(139,92,246,0.25)" }} />
              Частично
            </span>
          </div>
        </motion.div>

        {/* Level info */}
        <motion.div variants={fadeUp} className="glass-card rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-slate-300 mb-3">Прогресс обучения</h3>
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-black text-white">Уровень {s.progression_level}</p>
              <p className="text-slate-400 text-sm">из 30 возможных</p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-violet-300">{s.progression_level} слов/день</p>
              <p className="text-slate-500 text-xs">цель на сегодня</p>
            </div>
          </div>
          <div className="mt-3 h-2 rounded-full bg-white/5 overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-700"
              style={{
                width: `${(s.progression_level / 30) * 100}%`,
                background: "linear-gradient(90deg, #7c3aed, #06b6d4)",
              }}
            />
          </div>
        </motion.div>
      </motion.div>
    </Layout>
  );
}
