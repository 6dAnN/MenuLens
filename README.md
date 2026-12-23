# MenuLens - 你的 AI 美食助手

**线上地址**: https://menulens-omega.vercel.app （已部署 Vercel + Supabase 云数据库）

菜单识别点单 / 拍照识菜问答 / 个性化动态调整 / AI 菜谱助手。
邮箱验证码登录，数据存入云端数据库，可部署上线。

## 技术栈

- Next.js 16（前端 + API 一体）
- Supabase：邮箱 OTP 登录 + Postgres 数据库（行级安全，每人只能看到自己的数据）
- OpenRouter 低成本视觉模型（默认 `qwen/qwen3-vl-8b-instruct`，约 $0.25/百万 token）
- 部署目标：Vercel（免费）

## 本地启动（三步）

1. **创建 Supabase 项目**：到 [supabase.com](https://supabase.com) 免费新建项目。
   - 项目设置 Settings → API，复制 `Project URL` 和 `anon public key`，填入 `.env.local`
   - 打开 SQL Editor，粘贴并执行 `supabase/schema.sql`（建表 + 权限）
2. **启动**：`npm install && npm run dev`，打开 http://localhost:3000
3. **登录**：输入邮箱 → 收验证码 → 登录（免费档 Supabase 会代发验证码邮件）

> 邮件默认从 Supabase 域名发出，可能在垃圾邮件里。上线前建议在
> Supabase → Authentication → Emails 配置自定义 SMTP。

## 上线 Vercel（对外可用）

1. 把代码推到 GitHub：`git init && git add . && git commit -m "init"`，然后在 GitHub 建仓库并 push
2. 到 [vercel.com](https://vercel.com) 用 GitHub 登录 → Import 该仓库
3. 在 Environment Variables 里添加 `.env.local` 中的 4 个变量
4. Deploy，几分钟后获得 `https://xxx.vercel.app` 公开网址
5. 回 Supabase → Authentication → URL Configuration，把 Site URL 改为你的 Vercel 域名

`.env.local` 和 `key.txt` 已在 .gitignore 中，**不会**被提交。

## 目录结构

```
src/
  app/
    page.tsx            主页（需登录）
    login/              邮箱验证码登录
    api/analyze/        菜单/菜品图片识别
    api/chat/           对话式调整与追问
    api/recipe/         菜谱生成
  components/           四个功能面板 + 通用组件
  lib/ai.ts             OpenRouter 调用
  lib/prompts.ts        各功能 prompt（效果调优都改这里）
supabase/schema.sql     数据库建表脚本
```

## 成本参考（免费额度内可跑 MVP）

- Vercel Hobby：免费
- Supabase Free：500MB 数据库 + 5 万月活
- OpenRouter：识别一次菜单约 0.001 元人民币量级

