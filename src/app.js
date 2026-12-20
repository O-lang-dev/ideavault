import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { db } from "./db.js";
import { classify, CATEGORIES, STATUSES } from "./classify.js";
import {
  hashPassword,
  verifyPassword,
  createSession,
  parseSession,
  parseCookies,
  COOKIE_NAME,
  sessionMaxAge,
} from "./auth.js";
import { config } from "./config.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "..", "public");

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "32kb" }));

  // ---------- 工具 ----------
  const now = () => new Date().toISOString();
  const fail = (res, status, code, message) =>
    res.status(status).json({ error: { code, message } });

  function setSessionCookie(res, token) {
    const attrs = [
      `${COOKIE_NAME}=${encodeURIComponent(token)}`,
      "HttpOnly",
      "SameSite=Lax",
      "Path=/",
      `Max-Age=${Math.floor(sessionMaxAge / 1000)}`,
    ];
    if (config.isProd) attrs.push("Secure");
    res.setHeader("Set-Cookie", attrs.join("; "));
  }

  // 鉴权中间件：解析签名 Cookie，查用户是否存在
  function requireAuth(req, res, next) {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[COOKIE_NAME];
    const userId = parseSession(token);
    if (!userId) return fail(res, 401, "UNAUTHORIZED", "请先登录");
    const user = db
      .prepare("SELECT id, username FROM users WHERE id = ?")
      .get(userId);
    if (!user) return fail(res, 401, "UNAUTHORIZED", "登录已失效，请重新登录");
    req.user = user;
    next();
  }

  // ---------- 健康检查 ----------
  app.get("/health", (_req, res) => {
    res.json({
      status: "ok",
      uptime: Math.round(process.uptime()),
      timestamp: now(),
    });
  });

  // ---------- 鉴权接口 ----------
  app.post("/api/auth/register", (req, res) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== "string" || !/^[a-zA-Z0-9_]{3,20}$/.test(username)) {
      return fail(res, 400, "BAD_USERNAME", "用户名需为 3–20 位字母、数字或下划线");
    }
    if (typeof password !== "string" || password.length < 8 || password.length > 72) {
      return fail(res, 400, "BAD_PASSWORD", "密码长度需为 8–72 位");
    }
    const exists = db.prepare("SELECT id FROM users WHERE username = ?").get(username);
    if (exists) return fail(res, 409, "USER_EXISTS", "用户名已存在");

    const info = db
      .prepare("INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)")
      .run(username, hashPassword(password), now());
    const userId = Number(info.lastInsertRowid);
    setSessionCookie(res, createSession(userId));
    res.status(201).json({ id: userId, username });
  });

  app.post("/api/auth/login", (req, res) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== "string" || typeof password !== "string") {
      return fail(res, 400, "BAD_REQUEST", "请输入用户名和密码");
    }
    const user = db
      .prepare("SELECT id, username, password_hash FROM users WHERE username = ?")
      .get(username);
    if (!user || !verifyPassword(password, user.password_hash)) {
      return fail(res, 401, "BAD_CREDENTIALS", "用户名或密码错误");
    }
    setSessionCookie(res, createSession(user.id));
    res.json({ id: user.id, username: user.username });
  });

  app.post("/api/auth/logout", (_req, res) => {
    res.setHeader("Set-Cookie", `${COOKIE_NAME}=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0`);
    res.json({ ok: true });
  });

  app.get("/api/auth/me", requireAuth, (req, res) => {
    res.json(req.user);
  });

  // ---------- 灵感接口 ----------
  // 列表：支持 q / category / status 过滤，严格限定当前用户
  app.get("/api/ideas", requireAuth, (req, res) => {
    const { q, category, status } = req.query;
    const clauses = ["user_id = ?"];
    const params = [req.user.id];
    if (typeof q === "string" && q.trim()) {
      clauses.push("content LIKE ?");
      params.push(`%${q.trim()}%`);
    }
    if (typeof category === "string" && CATEGORIES.includes(category)) {
      clauses.push("category = ?");
      params.push(category);
    }
    if (typeof status === "string" && STATUSES.includes(status)) {
      clauses.push("status = ?");
      params.push(status);
    }
    const rows = db
      .prepare(
        `SELECT id, content, category, status, created_at, updated_at
         FROM ideas WHERE ${clauses.join(" AND ")} ORDER BY id DESC`,
      )
      .all(...params);
    res.json(rows);
  });

  app.post("/api/ideas", requireAuth, (req, res) => {
    const { content } = req.body ?? {};
    if (typeof content !== "string" || content.trim().length < 1 || content.length > 500) {
      return fail(res, 400, "BAD_CONTENT", "灵感正文需为 1–500 字符");
    }
    const text = content.trim();
    const { category } = classify(text);
    const ts = now();
    const info = db
      .prepare(
        `INSERT INTO ideas (user_id, content, category, status, created_at, updated_at)
         VALUES (?, ?, ?, 'inbox', ?, ?)`,
      )
      .run(req.user.id, text, category, ts, ts);
    const row = db
      .prepare("SELECT id, content, category, status, created_at, updated_at FROM ideas WHERE id = ?")
      .get(Number(info.lastInsertRowid));
    res.status(201).json(row);
  });

  app.patch("/api/ideas/:id", requireAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, "BAD_ID", "无效的 ID");
    const row = db.prepare("SELECT * FROM ideas WHERE id = ? AND user_id = ?").get(id, req.user.id);
    if (!row) return fail(res, 404, "NOT_FOUND", "灵感不存在");

    const { content, status, category } = req.body ?? {};
    if (content !== undefined) {
      if (typeof content !== "string" || content.trim().length < 1 || content.length > 500) {
        return fail(res, 400, "BAD_CONTENT", "灵感正文需为 1–500 字符");
      }
    }
    if (status !== undefined && !STATUSES.includes(status)) {
      return fail(res, 400, "BAD_STATUS", "状态值非法");
    }
    if (category !== undefined && !CATEGORIES.includes(category)) {
      return fail(res, 400, "BAD_CATEGORY", "分类值非法");
    }
    const newContent = content !== undefined ? content.trim() : row.content;
    const newCategory =
      category !== undefined
        ? category
        : content !== undefined
          ? classify(newContent).category
          : row.category;
    const newStatus = status !== undefined ? status : row.status;

    db.prepare(
      "UPDATE ideas SET content = ?, category = ?, status = ?, updated_at = ? WHERE id = ? AND user_id = ?",
    ).run(newContent, newCategory, newStatus, now(), id, req.user.id);
    const updated = db
      .prepare("SELECT id, content, category, status, created_at, updated_at FROM ideas WHERE id = ?")
      .get(id);
    res.json(updated);
  });

  app.delete("/api/ideas/:id", requireAuth, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return fail(res, 400, "BAD_ID", "无效的 ID");
    const info = db
      .prepare("DELETE FROM ideas WHERE id = ? AND user_id = ?")
      .run(id, req.user.id);
    if (info.changes === 0) return fail(res, 404, "NOT_FOUND", "灵感不存在");
    res.json({ ok: true });
  });

  // ---------- 静态资源与 SPA ----------
  app.use(express.static(PUBLIC_DIR));
  app.get("/", (_req, res) => res.sendFile(path.join(PUBLIC_DIR, "index.html")));

  // ---------- 统一 404 / 500 ----------
  app.use((req, res) => {
    if (req.path.startsWith("/api/")) {
      return fail(res, 404, "NOT_FOUND", "接口不存在");
    }
    res.status(404).type("html").send(notFoundPage());
  });

  app.use((err, req, res, _next) => {
    const isApi = req.path.startsWith("/api/");
    if (isApi) {
      return fail(res, 500, "INTERNAL", "服务器内部错误");
    }
    res.status(500).type("html").send(errorPage());
  });

  return app;
}

function notFoundPage() {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>404</title></head>
  <body style="font-family:sans-serif;text-align:center;padding:80px"><h1>404</h1><p>页面不存在</p>
  <a href="/">返回首页</a></body></html>`;
}

function errorPage() {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><title>500</title></head>
  <body style="font-family:sans-serif;text-align:center;padding:80px"><h1>500</h1><p>服务器开小差了，请稍后重试</p>
  <a href="/">返回首页</a></body></html>`;
}
