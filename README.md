# MenuLens - 你的 AI 美食助手

**线上地址**: https://menulens-omega.vercel.app （已部署 Vercel + Supabase 云数据库）

菜单识别点单 / 拍照识菜问答 / AI 菜谱助手 + 可下载菜谱海报。
邮箱验证码登录（QQ 邮箱 SMTP 发信），Agent 多轮对话式调整，数据存云端数据库。

## 功能

| 板块 | 说明 |
|---|---|
| 饮食日记 | 首页日历展示每日摄入，拍照识菜后可一键记入今日热量，也支持手动记录和删除 |
| 菜单点单 | 上传菜单照片 + 人数/预算/口味 → 识别菜品价格 → 生成点单方案，可对话调整（"不吃香菜""预算降 50"），并可生成朋友扫码投票的分享链接 |
| 拍照识菜 | 上传菜品照片 → 识别菜系、食材、烹饪方式、热量，可多轮追问 |
| 菜谱助手 | 按现有食材生成菜谱（JSON 结构化），附精美海报卡片，一键下载 PNG |
| 饮食洞察 | 汇总最近菜单、菜品、菜谱和评价搜索记录，生成饮食画像、忌口提醒与下一餐建议 |
| 历史记录 | 完整保存每次识别结果与全部对话记录，可随时回看 |

- PWA 安装：支持添加到手机桌面，静态资源安全缓存，移动端可继续拍照上传
- 输出为 Markdown 渲染（表格/加粗/标题），每段结果可一键复制
- 暖色主题，移动端适配（手机可直接拍照上传）

## 技术栈

- Next.js 16（前端 + API 一体），部署 Vercel
- Supabase：邮箱 OTP 登录 + Postgres（行级安全）+ QQ 邮箱自定义 SMTP
- OpenRouter 视觉模型 `qwen/qwen3-vl-8b-instruct`（约 ¥0.002/千次调用）
- 菜谱海报：Canvas 2D 绘制导出（中文零乱码）

## 本地启动

1. 创建 Supabase 项目，Settings → API 复制 URL 和 anon key 填入 `.env.local`
2. SQL Editor 执行 `supabase/schema.sql`（建表 + 行级安全 + 授权）
3. `npm install && npm run dev`，打开 http://localhost:3000
4. 自定义 SMTP：Authentication → SMTP Settings（本项目用 QQ 邮箱 smtp.qq.com:465 + 授权码）

已有数据库升级时，直接重新执行新版 `supabase/schema.sql` 即可；脚本包含 reviews 类型、profiles、feedback、diary_entries、只读分享快照和聚餐投票表。

## 部署 Vercel

已连接 GitHub 仓库自动部署：git push 到 main 分支即可自动上线。

部署后到 Supabase → Authentication → URL Configuration：
- Site URL 改为正式域名
- Redirect URLs 添加 `https://你的域名/auth/callback`

`.env.local` 和 `key.txt` 已在 .gitignore 中，不会被提交。

## 目录结构

```
src/
  app/
    page.tsx              主页（需登录）
    login/                邮箱验证码登录（含魔法链接 hash 兜底）
    auth/callback/        魔法链接回调
    api/analyze/          菜单/菜品图片识别
    api/chat/             Agent 多轮对话（持久化完整消息记录）
    api/recipe/           菜谱生成（JSON 结构化输出）
    api/diary/            饮食日记（月视图、记录、删除）
    api/insights/         饮食洞察（基于最近历史聚合）
    api/share/            创建 / 取消只读分享链接
    api/share-votes/      聚餐投票（读取 / 投票）
    share/[token]/        公开只读分享页
  components/
    ChatThread.tsx        Agent 对话界面（气泡 + 输入）
    ChatMessages.tsx      消息气泡渲染
    Markdown.tsx          Markdown 渲染（含转义清理）
    DiaryPanel.tsx        饮食日历与每日热量
    InsightsPanel.tsx     饮食洞察面板
    RecipePoster.tsx      菜谱海报（Canvas 绘制 + 下载）
    ShareAnalysisButton.tsx 分享方案按钮
    ShareVotePanel.tsx    分享页扫码投票
    ...
  lib/ai.ts               OpenRouter 调用
  lib/prompts.ts          各功能 prompt（效果调优改这里）
public/manifest.webmanifest PWA 安装配置
public/sw.js               静态资源缓存（不缓存 API / 登录页）
supabase/schema.sql       数据库建表脚本
```

