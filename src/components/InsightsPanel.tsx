"use client";

import { useCallback, useEffect, useState } from "react";
import {
  AlertTriangle,
  Clock3,
  Heart,
  Lightbulb,
  Loader2,
  PieChart,
  RefreshCw,
  Utensils,
} from "lucide-react";

type Insight = {
  summary: string;
  preferences: string[];
  watchouts: string[];
  suggestions: string[];
  nextMeal: string;
  confidence: "low" | "medium" | "high";
};

type Stats = {
  total: number;
  menu: number;
  dish: number;
  recipe: number;
  reviews: number;
};

type InsightResponse = {
  empty?: boolean;
  insight?: Insight;
  stats: Stats;
  generatedAt?: string;
  error?: string;
};

const CONFIDENCE_LABEL = {
  low: "样本较少",
  medium: "可参考",
  high: "趋势稳定",
};

const STAT_ITEMS = [
  { key: "total", label: "全部记录" },
  { key: "menu", label: "菜单点单" },
  { key: "dish", label: "拍照识菜" },
  { key: "recipe", label: "菜谱" },
  { key: "reviews", label: "餐厅评价" },
] as const;

export default function InsightsPanel({
  isGuest,
  cacheKey,
}: {
  isGuest: boolean;
  cacheKey: string;
}) {
  const storageKey = `ml-insights:${cacheKey}`;
  const [data, setData] = useState<InsightResponse | null>(null);
  const [loading, setLoading] = useState(!isGuest);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  const load = useCallback(
    async (force = false) => {
      if (isGuest) return;
      setError("");
      if (!force) {
        try {
          const cached = sessionStorage.getItem(storageKey);
          if (cached) {
            const parsed = JSON.parse(cached) as InsightResponse & { cachedAt: number };
            if (Date.now() - parsed.cachedAt < 10 * 60 * 1000) {
              setData(parsed);
              setLoading(false);
              return;
            }
          }
        } catch {
          sessionStorage.removeItem(storageKey);
        }
      }

      if (force) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await fetch("/api/insights", { cache: "no-store" });
        const next = (await res.json()) as InsightResponse;
        if (!res.ok) throw new Error(next.error || "生成洞察失败");
        setData(next);
        sessionStorage.setItem(storageKey, JSON.stringify({ ...next, cachedAt: Date.now() }));
      } catch (e) {
        setError(e instanceof Error ? e.message : "生成洞察失败");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [isGuest, storageKey]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  if (isGuest) {
    return (
      <p className="text-sm text-[var(--muted)]">
        登录后这里会基于你的历史记录生成饮食偏好、忌口提醒和下一餐建议。
      </p>
    );
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-[var(--muted)] py-8">
        <Loader2 className="w-4 h-4 animate-spin" /> 正在整理你的饮食记录...
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-[var(--accent)]">{error}</p>
        <button
          onClick={() => load(true)}
          className="inline-flex items-center gap-1.5 border border-[var(--line)] bg-[var(--surface)] rounded-md px-3 py-2 text-sm"
        >
          <RefreshCw className="w-4 h-4" /> 重试
        </button>
      </div>
    );
  }

  if (!data || data.empty || !data.insight) {
    return (
      <div className="py-8">
        <PieChart className="w-8 h-8 text-[var(--accent)] mb-3" />
        <h3 className="font-semibold mb-1">还没有足够的饮食记录</h3>
        <p className="text-sm text-[var(--muted)]">
          完成一次菜单识别、拍照识菜或菜谱生成后，这里会自动整理你的饮食趋势。
        </p>
      </div>
    );
  }

  const { insight, stats } = data;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-semibold">最近饮食画像</h3>
            <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)]">
              {CONFIDENCE_LABEL[insight.confidence]}
            </span>
          </div>
          {data.generatedAt && (
            <p className="inline-flex items-center gap-1 text-xs text-[var(--muted)] mt-1">
              <Clock3 className="w-3.5 h-3.5" />
              更新于 {new Date(data.generatedAt).toLocaleString("zh-CN")}
            </p>
          )}
        </div>
        <button
          onClick={() => load(true)}
          disabled={refreshing}
          className="inline-flex items-center gap-1.5 border border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)] rounded-md px-3 py-2 text-xs font-medium disabled:opacity-50 shrink-0"
          title="重新生成洞察"
        >
          {refreshing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
          更新
        </button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
        {STAT_ITEMS.map((item) => (
          <div key={item.key} className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-3">
            <p className="text-xl font-bold">{stats[item.key]}</p>
            <p className="text-xs text-[var(--muted)] mt-0.5">{item.label}</p>
          </div>
        ))}
      </div>

      <section>
        <p className="text-sm leading-7">{insight.summary}</p>
      </section>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
        <section>
          <h4 className="flex items-center gap-1.5 text-sm font-semibold mb-3">
            <Heart className="w-4 h-4 text-[var(--accent)]" /> 稳定偏好
          </h4>
          <ul className="space-y-2">
            {insight.preferences.map((item) => (
              <li key={item} className="text-sm leading-6 flex gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent)] mt-2.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h4 className="flex items-center gap-1.5 text-sm font-semibold mb-3">
            <AlertTriangle className="w-4 h-4 text-[#b7791f]" /> 需要留意
          </h4>
          <ul className="space-y-2">
            {insight.watchouts.map((item) => (
              <li key={item} className="text-sm leading-6 flex gap-2">
                <span className="w-1.5 h-1.5 rounded-full bg-[#b7791f] mt-2.5 shrink-0" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section>
        <h4 className="flex items-center gap-1.5 text-sm font-semibold mb-3">
          <Lightbulb className="w-4 h-4 text-[var(--good)]" /> 下一餐建议
        </h4>
        <ol className="space-y-2">
          {insight.suggestions.map((item, index) => (
            <li key={item} className="text-sm leading-6 flex gap-3">
              <span className="w-5 h-5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-semibold flex items-center justify-center shrink-0 mt-0.5">
                {index + 1}
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      </section>

      <section className="border-l-4 border-[var(--good)] bg-[#f3f8f2] rounded-r-lg px-4 py-3">
        <h4 className="flex items-center gap-1.5 text-sm font-semibold mb-1">
          <Utensils className="w-4 h-4 text-[var(--good)]" /> 推荐搭配
        </h4>
        <p className="text-sm leading-6">{insight.nextMeal}</p>
      </section>

      <p className="text-xs text-[var(--muted)]">
        洞察基于最近 {stats.total} 条记录生成，仅作日常饮食参考，不替代医生或营养师建议。
      </p>
    </div>
  );
}
