import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { api, StatsResponse } from "../api/client";
import Layout from "../components/Layout";
import ProgressRing from "../components/ProgressRing";

const fadeUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
};

export default function Dashboard() {
  const [stats, setStats] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const init = async () => {
      try {
        // Try to get queue to see if onboarding is done
        const queue = await api.getQueue().catch((e) => {
          if (e.message.includes("Onboarding")) return null;
          throw e;
        });

        if (queue === null) {
          // Try stats anyway
          const s = await api.getStats().catch(() => null);
          if (s) setStats(s);
          setNeedsOnboarding(true);
        } else {
          const s = await api.getStats();
          setStats(s);
        }
      } catch {
        setNeedsOnboarding(true);
      } finally {
        setLoading(false);
      }
    };
    init();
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

  if (needsOnboarding && !stats) {
    return (
      <Layout>
        <div className="flex flex-col items-center justify-center h-64 gap-6 text-center">
          <div className="text-6xl">🎯</div>
          <div>
            <h2 className="text-2xl font-bold text-white mb-2">Начнём обучение!</h2>
            <p className="text-slate-400">Выберите набор слов и отметьте, что уже знаете</p>
          </div>
          <button
            onClick={() => navigate("/onboarding")}
            className="gradient-bg px-8 py-4 rounded-2xl font-bold text-white text-lg"
          >
            Начать настройку →
          </button>
        </div>
      </Layout>
    );
  }

  const s = stats!;
  const todayProgress = s.daily_target > 0 ? s.daily_done / s.daily_target : 0;
  const dayNumber = s.current_streak || 1;

  // Last 7 days for calendar
  const last7 = s.history.slice(-7);

  return (
    <Layout>
      <motion.div
        initial="initial"
        animate="animate"
        transition={{ staggerChildren: 0.08 }}
        className="space-y-6"
      >
        {/* Header */}
        <motion.div variants={fadeUp} className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-black text-white">
              Привет! 👋
            </h1>
            <p className="text-slate-400 mt-1">
              {s.daily_done >= s.daily_target && s.daily_target > 0
                ? "Сегодняшняя цель выполнена! 🎉"
                : `Сегодня осталось выучить ${Math.max(0, s.daily_target - s.daily_done)} новых слов`}
            </p>
          </div>
          <div
            className="px-4 py-2 rounded-2xl font-bold text-white flex items-center gap-2"
            style={{
              background: "linear-gradient(135deg, rgba(251,146,60,0.2), rgba(239,68,68,0.2))",
              border: "1px solid rgba(251,146,60,0.3)",
            }}
          >
            <span>🔥</span>
            <span>День {dayNumber}</span>
          </div>
        </motion.div>

        {/* Stats grid */}
        <motion.div variants={fadeUp} className="grid grid-cols-2 gap-4">
          {/* Mastered / CEFR */}
          <div className="glass-card rounded-2xl p-5">
            <p className="text-slate-400 text-xs font-medium mb-1">Уровень</p>
            <div className="flex items-end gap-2 mb-3">
              <span className="text-3xl font-black gradient-text">{s.cefr_level}</span>
              <span className="text-slate-500 text-sm mb-1">→ {s.cefr_next}</span>
            </div>
            <div className="h-1.5 rounded-full bg-white/5 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-700"
                style={{
                  width: `${s.cefr_progress * 100}%`,
                  background: "linear-gradient(90deg, #7c3aed, #06b6d4)",
                }}
              />
            </div>
            <p className="text-slate-500 text-xs mt-2">{s.words_mastered} слов усвоено</p>
          </div>

          {/* Today's progress */}
          <div className="glass-card rounded-2xl p-5 flex items-center gap-4">
            <ProgressRing progress={todayProgress} size={70} strokeWidth={5}>
              <span className="text-sm font-bold text-white">{s.daily_done}</span>
            </ProgressRing>
            <div>
              <p className="text-slate-400 text-xs font-medium">Сегодня</p>
              <p className="text-white font-bold text-lg mt-0.5">
                {s.daily_done}/{s.daily_target}
              </p>
              <p className="text-slate-500 text-xs">новых слов</p>
            </div>
          </div>

          {/* Streak */}
          <div className="glass-card rounded-2xl p-5">
            <p className="text-slate-400 text-xs font-medium mb-2">Серия</p>
            <div className="flex items-center gap-2">
              <span className="text-2xl">🔥</span>
              <span className="text-3xl font-black text-white">{s.current_streak}</span>
              <span className="text-slate-500 text-sm">дн.</span>
            </div>
            <p className="text-slate-500 text-xs mt-1">Рекорд: {s.longest_streak} дн.</p>
          </div>

          {/* In progress */}
          <div className="glass-card rounded-2xl p-5">
            <p className="text-slate-400 text-xs font-medium mb-2">В процессе</p>
            <div className="flex items-end gap-1.5">
              <span className="text-3xl font-black text-white">{s.words_in_progress}</span>
              <span className="text-slate-500 text-sm mb-1">слов</span>
            </div>
            <p className="text-slate-500 text-xs mt-1">Уровень {s.progression_level}/30</p>
          </div>
        </motion.div>

        {/* CTA Button */}
        <motion.button
          variants={fadeUp}
          onClick={() => navigate(needsOnboarding ? "/onboarding" : "/training")}
          className="w-full py-5 rounded-2xl font-bold text-xl text-white transition-all duration-200 active:scale-[0.98]"
          style={{
            background: "linear-gradient(135deg, #7c3aed, #06b6d4)",
            boxShadow: "0 0 40px rgba(139,92,246,0.3), 0 20px 40px rgba(0,0,0,0.3)",
          }}
          whileHover={{ scale: 1.01, boxShadow: "0 0 60px rgba(139,92,246,0.4)" }}
          whileTap={{ scale: 0.98 }}
        >
          {needsOnboarding ? "Настроить обучение →" : "Начать тренировку →"}
        </motion.button>

        {/* Last 7 days */}
        <motion.div variants={fadeUp} className="glass-card rounded-2xl p-5">
          <h3 className="text-sm font-semibold text-slate-300 mb-4">Активность (7 дней)</h3>
          <div className="flex items-end gap-2 h-16">
            {last7.map((day, i) => {
              const height = day.new_learned > 0
                ? Math.max(20, (day.new_learned / Math.max(...last7.map((d) => d.new_learned || 1), 1)) * 64)
                : 4;
              return (
                <div key={i} className="flex-1 flex flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t-sm transition-all duration-500"
                    style={{
                      height: `${height}px`,
                      background: day.completed
                        ? "linear-gradient(135deg, #7c3aed, #06b6d4)"
                        : day.new_learned > 0
                        ? "rgba(139,92,246,0.4)"
                        : "rgba(255,255,255,0.05)",
                    }}
                    title={`${day.date}: ${day.new_learned} слов`}
                  />
                  <span className="text-xs text-slate-600">
                    {new Date(day.date).toLocaleDateString("ru", { weekday: "narrow" })}
                  </span>
                </div>
              );
            })}
          </div>
        </motion.div>

        {/* Extra stats row */}
        <motion.div variants={fadeUp} className="grid grid-cols-3 gap-3">
          <div className="glass-card rounded-2xl p-4 text-center">
            <p className="text-2xl font-black text-white">{s.total_words}</p>
            <p className="text-slate-500 text-xs mt-1">всего слов</p>
          </div>
          <div className="glass-card rounded-2xl p-4 text-center">
            <p className="text-2xl font-black text-white">{Math.round(s.accuracy_7d * 100)}%</p>
            <p className="text-slate-500 text-xs mt-1">точность (7д)</p>
          </div>
          <div className="glass-card rounded-2xl p-4 text-center">
            <p className="text-2xl font-black text-white">{s.words_known_preset}</p>
            <p className="text-slate-500 text-xs mt-1">уже знал</p>
          </div>
        </motion.div>
      </motion.div>
    </Layout>
  );
}
