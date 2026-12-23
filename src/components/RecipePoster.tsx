"use client";

import { useState } from "react";
import { Download, Loader2, Lightbulb, UtensilsCrossed } from "lucide-react";

export type RecipeData = {
  name: string;
  intro: string;
  ingredients: string[];
  steps: string[];
  tips: string[];
};

// 从模型输出的 markdown 中解析海报所需结构
export function parseRecipe(markdown: string): RecipeData | null {
  const pick = (title: string) => {
    const m = markdown.match(new RegExp(`## ${title}\\s*\\n([\\s\\S]*?)(?=\\n## |$)`));
    return m ? m[1].trim() : "";
  };
  // 模型有时把菜名直接作为第一个 ## 标题，而不是写 "## 菜名"
  let name = pick("菜名").split("\n")[0]?.replace(/\*\*/g, "").trim();
  if (!name) {
    const m = markdown.match(/^## (?!简介|食材|步骤|小贴士|备选推荐)(.+)$/m);
    name = m ? m[1].replace(/\*\*/g, "").trim() : "";
  }
  const intro = pick("简介").split("\n")[0]?.trim() || "家常美味，值得一试";
  const listLines = (s: string) =>
    s.split("\n").map((l) => l.replace(/^[-*]\s*|^\d+[.、)]\s*/g, "").replace(/\*\*/g, "").trim()).filter(Boolean);
  const ingredients = listLines(pick("食材"));
  const steps = listLines(pick("步骤"));
  const tips = listLines(pick("小贴士"));
  if (!name || ingredients.length === 0 || steps.length === 0) return null;
  return { name, intro, ingredients, steps, tips };
}

/* ---------- Canvas 海报绘制 ---------- */

const W = 880;
const PAD = 56;
const FONT = '"PingFang SC", "Microsoft YaHei", sans-serif';

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  let line = "";
  for (const ch of text) {
    if (ctx.measureText(line + ch).width > maxWidth && line) {
      lines.push(line);
      line = ch;
    } else {
      line += ch;
    }
  }
  if (line) lines.push(line);
  return lines;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPoster(data: RecipeData): HTMLCanvasElement {
  const scale = 2;
  const measure = document.createElement("canvas").getContext("2d")!;
  const setFont = (ctx: CanvasRenderingContext2D, size: number, weight = 400) => {
    ctx.font = `${weight} ${size}px ${FONT}`;
  };

  // ---- 第一遍：计算总高度 ----
  let y = PAD;
  y += 30 + 18; // 品牌行
  setFont(measure, 56, 800);
  const titleLines = wrapText(measure, data.name, W - PAD * 2);
  y += titleLines.length * 72;
  setFont(measure, 24);
  const introLines = wrapText(measure, data.intro, W - PAD * 2);
  y += introLines.length * 38 + 26;
  y += 40; // 分隔条

  // 食材
  y += 44;
  setFont(measure, 24);
  let px = PAD;
  const pillRows: { text: string; w: number }[][] = [[]];
  for (const ing of data.ingredients) {
    const w = measure.measureText(ing).width + 40;
    if (px + w > W - PAD && pillRows[pillRows.length - 1].length) {
      pillRows.push([]);
      px = PAD;
    }
    pillRows[pillRows.length - 1].push({ text: ing, w });
    px += w + 14;
  }
  y += pillRows.length * 58 + 24;

  // 步骤
  y += 44;
  setFont(measure, 24);
  const stepLineSets = data.steps.map((s) => wrapText(measure, s, W - PAD * 2 - 56));
  y += stepLineSets.reduce((acc, lines) => acc + Math.max(40, lines.length * 40) + 14, 0) + 12;

  // 小贴士
  let tipsH = 0;
  if (data.tips.length) {
    setFont(measure, 23);
    const tipLineSets = data.tips.map((t) => wrapText(measure, "· " + t, W - PAD * 2 - 64));
    tipsH = 70 + tipLineSets.reduce((acc, l) => acc + l.length * 38, 0) + 14;
    y += tipsH + 8;
  }
  y += 64; // 页脚

  // ---- 第二遍：正式绘制 ----
  const canvas = document.createElement("canvas");
  canvas.width = W * scale;
  canvas.height = Math.ceil(y) * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);

  // 背景
  const grad = ctx.createLinearGradient(0, 0, 0, y);
  grad.addColorStop(0, "#fff8ec");
  grad.addColorStop(1, "#fdeeda");
  ctx.fillStyle = grad;
  roundRect(ctx, 0, 0, W, y, 32);
  ctx.fill();

  let cy = PAD;
  // 品牌行
  ctx.fillStyle = "#d94f2b";
  roundRect(ctx, PAD, cy, 30, 30, 8);
  ctx.fill();
  setFont(ctx, 17, 700);
  ctx.fillStyle = "#fff";
  ctx.fillText("ML", PAD + 5, cy + 21);
  setFont(ctx, 20, 600);
  ctx.fillStyle = "#b0724f";
  ctx.fillText("MENULENS · 家常菜谱", PAD + 42, cy + 22);
  cy += 48;

  // 菜名
  setFont(ctx, 56, 800);
  ctx.fillStyle = "#2e1d12";
  for (const line of titleLines) {
    ctx.fillText(line, PAD, cy + 52);
    cy += 72;
  }
  // 简介
  setFont(ctx, 24);
  ctx.fillStyle = "#9a7f6d";
  for (const line of introLines) {
    ctx.fillText(line, PAD, cy + 26);
    cy += 38;
  }
  cy += 26;
  ctx.fillStyle = "#d94f2b";
  roundRect(ctx, PAD, cy, 90, 6, 3);
  ctx.fill();
  cy += 40;

  // 食材
  setFont(ctx, 28, 700);
  ctx.fillStyle = "#3a2a20";
  ctx.fillText("🥘 食材用料", PAD, cy + 22);
  cy += 44;
  for (const row of pillRows) {
    let rx = PAD;
    for (const pill of row) {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#f0dfcd";
      ctx.lineWidth = 1.5;
      roundRect(ctx, rx, cy, pill.w, 44, 22);
      ctx.fill();
      ctx.stroke();
      setFont(ctx, 24);
      ctx.fillStyle = "#5c4636";
      ctx.fillText(pill.text, rx + 20, cy + 30);
      rx += pill.w + 14;
    }
    cy += 58;
  }
  cy += 24;

  // 步骤
  setFont(ctx, 28, 700);
  ctx.fillStyle = "#3a2a20";
  ctx.fillText("👨‍🍳 烹饪步骤", PAD, cy + 22);
  cy += 44;
  data.steps.forEach((step, i) => {
    const lines = stepLineSets[i];
    ctx.fillStyle = "#d94f2b";
    ctx.beginPath();
    ctx.arc(PAD + 18, cy + 19, 18, 0, Math.PI * 2);
    ctx.fill();
    setFont(ctx, 22, 700);
    ctx.fillStyle = "#fff";
    const numW = ctx.measureText(String(i + 1)).width;
    ctx.fillText(String(i + 1), PAD + 18 - numW / 2, cy + 27);
    setFont(ctx, 24);
    ctx.fillStyle = "#4a382c";
    lines.forEach((line, li) => {
      ctx.fillText(line, PAD + 56, cy + 28 + li * 40);
    });
    cy += Math.max(40, lines.length * 40) + 14;
  });
  cy += 12;

  // 小贴士
  if (data.tips.length) {
    ctx.fillStyle = "#ffffff";
    ctx.strokeStyle = "#e8b48a";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    roundRect(ctx, PAD, cy, W - PAD * 2, tipsH, 16);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    let ty = cy + 26;
    setFont(ctx, 26, 700);
    ctx.fillStyle = "#b0724f";
    ctx.fillText("💡 小贴士", PAD + 24, ty + 10);
    ty += 44;
    setFont(ctx, 23);
    ctx.fillStyle = "#7a6353";
    for (const tip of data.tips) {
      for (const line of wrapText(ctx, "· " + tip, W - PAD * 2 - 64)) {
        ctx.fillText(line, PAD + 24, ty);
        ty += 38;
      }
    }
    cy += tipsH + 8;
  }

  // 页脚
  setFont(ctx, 18);
  ctx.fillStyle = "#c4a88f";
  const footer = "MenuLens · 你的 AI 美食助手";
  ctx.fillText(footer, (W - ctx.measureText(footer).width) / 2, cy + 40);

  return canvas;
}

export default function RecipePoster({ data }: { data: RecipeData }) {
  const [downloading, setDownloading] = useState(false);

  function download() {
    if (downloading) return;
    setDownloading(true);
    try {
      const canvas = drawPoster(data);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `MenuLens菜谱-${data.name}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
      }, "image/png");
    } catch (err) {
      console.error("poster export failed", err);
      alert("海报生成失败，请重试");
    } finally {
      setDownloading(false);
    }
  }

  return (
    <div>
      <PosterPreview data={data} />
      <button
        onClick={download}
        disabled={downloading}
        className="mt-3 bg-[var(--ink)] text-white rounded-md px-4 py-2.5 text-sm font-medium flex items-center gap-2 disabled:opacity-60"
      >
        {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
        {downloading ? "生成中..." : "下载菜谱海报"}
      </button>
    </div>
  );
}

// 页面上的海报预览（DOM 渲染）
function PosterPreview({ data }: { data: RecipeData }) {
  return (
    <div className="overflow-x-auto pb-2">
      <div
        style={{
          width: 440,
          background: "linear-gradient(180deg, #fff8ec 0%, #fdeeda 100%)",
          borderRadius: 20,
          padding: "32px 30px 24px",
          color: "#3a2a20",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 14 }}>
          <div style={{ width: 22, height: 22, borderRadius: 6, background: "#d94f2b", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <UtensilsCrossed style={{ width: 13, height: 13, color: "#fff" }} />
          </div>
          <span style={{ fontSize: 11, letterSpacing: 2, color: "#b0724f", fontWeight: 600 }}>MENULENS · 家常菜谱</span>
        </div>
        <div style={{ fontSize: 34, fontWeight: 800, lineHeight: 1.25, color: "#2e1d12" }}>{data.name}</div>
        <div style={{ fontSize: 13, color: "#9a7f6d", marginTop: 6, lineHeight: 1.6 }}>{data.intro}</div>
        <div style={{ height: 3, width: 56, background: "#d94f2b", borderRadius: 2, margin: "16px 0 20px" }} />

        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>🥘 食材用料</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 22 }}>
          {data.ingredients.map((ing, i) => (
            <span key={i} style={{ background: "#fff", border: "1px solid #f0dfcd", borderRadius: 999, padding: "5px 12px", fontSize: 12.5, color: "#5c4636" }}>
              {ing}
            </span>
          ))}
        </div>

        <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 10 }}>👨‍🍳 烹饪步骤</div>
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 22 }}>
          {data.steps.map((step, i) => (
            <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
              <div style={{ width: 22, height: 22, borderRadius: "50%", background: "#d94f2b", color: "#fff", fontSize: 12, fontWeight: 700, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, marginTop: 1 }}>
                {i + 1}
              </div>
              <div style={{ fontSize: 13, lineHeight: 1.7, color: "#4a382c" }}>{step}</div>
            </div>
          ))}
        </div>

        {data.tips.length > 0 && (
          <div style={{ background: "#fff", border: "1px dashed #e8b48a", borderRadius: 12, padding: "14px 16px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 14, fontWeight: 700, marginBottom: 8, color: "#b0724f" }}>
              <Lightbulb style={{ width: 15, height: 15 }} /> 小贴士
            </div>
            {data.tips.map((tip, i) => (
              <div key={i} style={{ fontSize: 12.5, color: "#7a6353", lineHeight: 1.8 }}>· {tip}</div>
            ))}
          </div>
        )}

        <div style={{ textAlign: "center", fontSize: 10.5, color: "#c4a88f", marginTop: 20, letterSpacing: 1 }}>
          MenuLens · 你的 AI 美食助手
        </div>
      </div>
    </div>
  );
}

