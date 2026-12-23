# IdeaVault · 灵感速记与智能归类工具

> Vibe Coding 综合实训项目 ｜ 方向：效率工具
> 为经常冒出零碎想法却难以归整的人，提供随手记下、自动归类、随时检索的轻量 Web 工具。

## 在线地址与仓库

- **线上地址**：`https://ideavault-notes.app.workbuddy.host/?sharecode=PMVCNA3PU2`（原腾讯云 CloudBase 环境到期隔离后迁移，前端自动透传 sharecode 参数）
- **健康检查**：`https://ideavault-notes.app.workbuddy.host/health?sharecode=PMVCNA3PU2`
- **Git 仓库**：`https://github.com/O-lang-dev/ideavault`
- **演示账号**：`demo` / `Demo@12345`（种子数据含 5 条灵感）
- **健康检查**：`/health`

## 功能

- 注册 / 登录（scrypt 加盐哈希 + 签名会话 Cookie）
- 灵感增 / 删 / 改，状态流转（待整理 → 已完成 → 已归档）
- 按内容搜索、按分类 / 状态筛选
- **亮点：本地关键词智能归类**，记下即自动打标签，无需外部 AI 密钥，可离线运行
- 用户数据完全隔离，统一 404 / 500 错误页，输入校验

## 技术栈

Node.js 22 + Express 4 + Node 内置 `node:sqlite`（零外部数据库依赖）+ 原生前端；测试用 `node:test`；CI 用 GitHub Actions。

## 本地启动

```bash
npm install
cp .env.example .env          # 可选：按需修改端口/密钥/数据库路径
npm start
# 打开 http://localhost:3000
```

首次启动自动建表并写入种子数据（演示账号）。设置 `SEED_ON_START=false` 可跳过。

## 测试

```bash
npm test        # 11 条自动化测试：健康检查、鉴权、CRUD、数据隔离、筛选、分类、非法输入
npm run lint    # ESLint
npm run build   # 生成 dist/ 静态资源
npm run ci      # lint + test + build 一条龙
```

## 部署

本项目零外部数据库依赖，任意支持 Node.js 22 的平台均可部署（Render / Railway / 云服务器）：

1. 平台新建 Web Service，运行时选 Node.js 22，构建命令 `npm install`，启动命令 `npm start`。
2. 配置环境变量（**切勿提交真实值**）：
   - `SESSION_SECRET`：随机强字符串（可用 `openssl rand -hex 32` 生成）
   - `PORT`：多数平台自动注入，无需手动设置
   - `SEED_ON_START=true`：首次部署写入种子数据
   - `DB_PATH`：持久化磁盘上的路径（如平台提供持久卷则指向该卷，重启后数据仍在）
3. 部署完成后访问 `/health` 应返回 `{"status":"ok",...}`，用演示账号登录验证。

> 注意：若平台无持久化磁盘，SQLite 文件在重启后会重置；可改为每次启动重新 seed，或接入平台提供的持久卷 / 数据库。

### 本次实际部署（腾讯云 CloudBase）

- 环境：`incredible-hamster-d8cgi1a6cb3de`（上海，体验版）
- 服务：`ideavault`（CloudBase Run 容器型，公网访问）
- 线上地址：`https://ideavault-369253-11-1568137673.sh.run.tcloudbase.com/`
- 健康检查：`https://ideavault-369253-11-1568137673.sh.run.tcloudbase.com/health`
- 运行配置：Node.js 22（Dockerfile）、`npm start`、端口 `3000`、0.5 CPU / 1 GB、1–3 实例
- 环境变量：`SESSION_SECRET`（随机强串）、`SEED_ON_START=true`、`NODE_ENV=production`、`PORT=3000`
- 说明：容器无持久卷，重启后 SQLite 数据重置并自动重建演示账号

## CI/CD

`.github/workflows/ci.yml`：

- **触发**：`push` 或 `pull_request` 到 `main` / `master`
- **build-test job**：安装依赖 → lint → test → build，任一失败即阻断
- **deploy job**：仅在 `push` 到主分支且 `build-test` 全部通过后才执行；通过 `DEPLOY_HOOK_URL` secret 触发平台部署（未配置则跳过，平台也可监听通过状态自行部署）
- **回滚**：流水线失败时不会触发部署；线上出问题可在平台一键回滚到上一个成功版本，或 `git revert` 后重新推送触发流水线

## 目录结构

```
src/         后端（config / db / auth / classify / app / server）
public/      前端（index.html / style.css / app.js）
test/        自动化测试（_setup / auth / ideas / classify）
scripts/     构建脚本
.github/     CI 工作流
spec.md      需求规格
AI_LOG.md    Vibe Coding 过程记录
```
