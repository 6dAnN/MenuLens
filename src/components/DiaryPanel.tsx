"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Flame,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";

type DiaryEntry = {
  id: string;
  analysis_id: string | null;
  entry_date: string;
  title: string;
  calories: number;
  note: string;
  source: "manual" | "dish";
  created_at: string;
};

const WEEKDAYS = ["一", "二", "三", "四", "五", "六", "日"];

function dateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function monthKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

export default function DiaryPanel({ isGuest }: { isGuest: boolean }) {
  const today = dateKey(new Date());
  const [cursor, setCursor] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [entries, setEntries] = useState<DiaryEntry[]>([]);
  const [loading, setLoading] = useState(!isGuest);
  const [error, setError] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [title, setTitle] = useState("");
  const [calories, setCalories] = useState("");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<string | null>(null);

  const currentMonth = monthKey(cursor);
  const load = useCallback(
    async (showSpinner = true) => {
      if (isGuest) return;
      if (showSpinner) setLoading(true);
      setError("");
      try {
        const res = await fetch(`/api/diary?month=${currentMonth}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "读取饮食日记失败");
        setEntries(data.entries || []);
      } catch (e) {
        setError(e instanceof Error ? e.message : "读取饮食日记失败");
      } finally {
        if (showSpinner) setLoading(false);
      }
    },
    [currentMonth, isGuest]
  );

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void load();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [load]);

  const entriesByDate = useMemo(() => {
    const map = new Map<string, DiaryEntry[]>();
    for (const entry of entries) {
      const list = map.get(entry.entry_date) || [];
      list.push(entry);
      map.set(entry.entry_date, list);
    }
    return map;
  }, [entries]);

  const selectedEntries = entriesByDate.get(selectedDate) || [];
  const selectedCalories = selectedEntries.reduce((sum, entry) => sum + entry.calories, 0);
  const todayCalories = (entriesByDate.get(today) || []).reduce(
    (sum, entry) => sum + entry.calories,
    0
  );

  const calendarDays = useMemo(() => {
    const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
    const offset = (first.getDay() + 6) % 7;
    const start = new Date(first);
    start.setDate(first.getDate() - offset);
    return Array.from({ length: 42 }, (_, index) => {
      const day = new Date(start);
      day.setDate(start.getDate() + index);
      return day;
    });
  }, [cursor]);

  function moveMonth(offset: number) {
    const next = new Date(cursor.getFullYear(), cursor.getMonth() + offset, 1);
    setCursor(next);
    const nextSelected = new Date(next.getFullYear(), next.getMonth(), 1);
    setSelectedDate(dateKey(nextSelected));
  }

  function selectDay(day: Date) {
    if (day.getMonth() !== cursor.getMonth() || day.getFullYear() !== cursor.getFullYear()) {
      setCursor(new Date(day.getFullYear(), day.getMonth(), 1));
    }
    setSelectedDate(dateKey(day));
  }

  async function addEntry() {
    const value = Number(calories);
    if (!title.trim() || !Number.isFinite(value) || value < 0 || saving) return;
    setSaving(true);
    try {
      const res = await fetch("/api/diary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          calories: value,
          note,
          entryDate: selectedDate,
          source: "manual",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "保存失败");
      setTitle("");
      setCalories("");
      setNote("");
      setShowForm(false);
      await load(false);
    } catch (e) {
      alert(e instanceof Error ? e.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  async function removeEntry(id: string) {
    if (!confirm("确定删除这条摄入记录吗？")) return;
    setDeleting(id);
    try {
      const res = await fetch("/api/diary", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "删除失败");
      setEntries((current) => current.filter((entry) => entry.id !== id));
    } catch (e) {
      alert(e instanceof Error ? e.message : "删除失败");
    } finally {
      setDeleting(null);
    }
  }

  if (isGuest) {
    return (
      <p className="text-sm text-[var(--muted)]">
        登录后这里会显示你的饮食日历，并汇总每日摄入热量。
      </p>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-4">
          <p className="text-xs text-[var(--muted)] mb-1">今日摄入</p>
          <p className="text-2xl font-bold flex items-center gap-1.5">
            <Flame className="w-5 h-5 text-[var(--accent)]" />
            {todayCalories}
            <span className="text-xs font-normal text-[var(--muted)]">千卡</span>
          </p>
        </div>
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-4">
          <p className="text-xs text-[var(--muted)] mb-1">所选日期</p>
          <p className="text-2xl font-bold">
            {selectedCalories}
            <span className="text-xs font-normal text-[var(--muted)] ml-1">千卡</span>
          </p>
        </div>
        <div className="bg-[var(--surface)] border border-[var(--line)] rounded-lg p-4 col-span-2 sm:col-span-1">
          <p className="text-xs text-[var(--muted)] mb-1">本月记录</p>
          <p className="text-2xl font-bold">{entries.length}</p>
        </div>
      </div>

      <section>
        <div className="flex items-center justify-between mb-3">
          <h3 className="flex items-center gap-2 font-semibold">
            <CalendarDays className="w-4 h-4 text-[var(--accent)]" />
            {cursor.getFullYear()} 年 {cursor.getMonth() + 1} 月
          </h3>
          <div className="flex items-center gap-1">
            <button
              onClick={() => moveMonth(-1)}
              className="w-8 h-8 border border-[var(--line)] bg-[var(--surface)] rounded-md flex items-center justify-center hover:border-[var(--accent)]"
              title="上个月"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => moveMonth(1)}
              className="w-8 h-8 border border-[var(--line)] bg-[var(--surface)] rounded-md flex items-center justify-center hover:border-[var(--accent)]"
              title="下个月"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs text-[var(--muted)] mb-1">
          {WEEKDAYS.map((day) => (
            <div key={day} className="py-1">{day}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-1">
          {calendarDays.map((day) => {
            const key = dateKey(day);
            const dayEntries = entriesByDate.get(key) || [];
            const dayCalories = dayEntries.reduce((sum, entry) => sum + entry.calories, 0);
            const inMonth = day.getMonth() === cursor.getMonth();
            const selected = key === selectedDate;
            return (
              <button
                key={key}
                onClick={() => selectDay(day)}
                className={`min-h-14 sm:min-h-[4.5rem] border rounded-md p-1.5 text-left transition-colors ${
                  selected
                    ? "border-[var(--accent)] bg-[var(--accent-soft)]"
                    : "border-[var(--line)] bg-[var(--surface)] hover:border-[var(--accent)]/60"
                } ${inMonth ? "" : "opacity-40"}`}
              >
                <span className={`text-xs font-medium ${key === today ? "text-[var(--accent)]" : ""}`}>
                  {day.getDate()}
                </span>
                {dayCalories > 0 && (
                  <span className="block text-[10px] text-[var(--good)] mt-1 truncate">
                    {dayCalories} 千卡
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <div className="flex items-center justify-between gap-3 mb-3">
          <div>
            <h3 className="font-semibold">{selectedDate} 的摄入</h3>
            <p className="text-xs text-[var(--muted)] mt-0.5">
              共 {selectedEntries.length} 条，{selectedCalories} 千卡
            </p>
          </div>
          <button
            onClick={() => setShowForm((value) => !value)}
            className="inline-flex items-center gap-1.5 bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md px-3 py-2 text-xs font-medium"
          >
            <Plus className="w-3.5 h-3.5" /> 手动记录
          </button>
        </div>

        {showForm && (
          <div className="grid grid-cols-1 sm:grid-cols-[1fr_120px_auto] gap-2 mb-4">
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="食物名称"
              className="border border-[var(--line)] bg-[var(--surface)] rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
            />
            <input
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              type="number"
              min={0}
              placeholder="千卡"
              className="border border-[var(--line)] bg-[var(--surface)] rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
            />
            <button
              onClick={addEntry}
              disabled={!title.trim() || !calories || saving}
              className="bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-white rounded-md px-4 py-2.5 text-sm font-medium disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              保存
            </button>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="备注（可留空，如：半碗、少油）"
              className="sm:col-span-3 border border-[var(--line)] bg-[var(--surface)] rounded-md px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
            />
          </div>
        )}

        {loading ? (
          <p className="flex items-center gap-2 text-sm text-[var(--muted)] py-4">
            <Loader2 className="w-4 h-4 animate-spin" /> 加载中...
          </p>
        ) : error ? (
          <p className="text-sm text-[var(--accent)]">{error}</p>
        ) : selectedEntries.length === 0 ? (
          <p className="text-sm text-[var(--muted)] py-4">
            这一天还没有记录。可以在“拍照识菜”识别后一键记入，也可以手动添加。
          </p>
        ) : (
          <div className="space-y-2">
            {selectedEntries.map((entry) => (
              <div
                key={entry.id}
                className="bg-[var(--surface)] border border-[var(--line)] rounded-lg px-4 py-3 flex items-center gap-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium truncate">{entry.title}</p>
                  <p className="text-xs text-[var(--muted)] mt-0.5">
                    {entry.source === "dish" ? "拍照识菜" : "手动记录"}
                    {entry.note ? ` · ${entry.note}` : ""}
                  </p>
                </div>
                <span className="text-sm font-semibold shrink-0">{entry.calories} 千卡</span>
                <button
                  onClick={() => removeEntry(entry.id)}
                  disabled={deleting === entry.id}
                  className="text-[var(--muted)] hover:text-[var(--accent)] p-1 shrink-0"
                  title="删除记录"
                >
                  {deleting === entry.id ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Trash2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
