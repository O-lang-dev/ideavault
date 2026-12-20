import fs from "node:fs";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { config } from "./config.js";
import { hashPassword } from "./auth.js";
import { classify } from "./classify.js";

// 确保数据目录存在
fs.mkdirSync(path.dirname(config.dbPath), { recursive: true });

export const db = new DatabaseSync(config.dbPath);
db.exec("PRAGMA journal_mode = WAL;");
db.exec("PRAGMA foreign_keys = ON;");

db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    username      TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at    TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS ideas (
    id         INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id    INTEGER NOT NULL,
    content    TEXT NOT NULL,
    category   TEXT NOT NULL,
    status     TEXT NOT NULL DEFAULT 'inbox',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  );

  CREATE INDEX IF NOT EXISTS idx_ideas_user ON ideas(user_id);
`);

// 种子数据：演示账号 demo / Demo@12345 ，附带数条灵感
export function seed() {
  const exists = db
    .prepare("SELECT id FROM users WHERE username = ?")
    .get("demo");
  if (exists) return false;

  const now = new Date().toISOString();
  const info = db
    .prepare(
      "INSERT INTO users (username, password_hash, created_at) VALUES (?, ?, ?)",
    )
    .run("demo", hashPassword("Demo@12345"), now);
  const uid = Number(info.lastInsertRowid);

  const samples = [
    "明天上午的项目会议要准备上线方案",
    "突然有个想法：做一个自动整理读书笔记的工具",
    "晚上顺路买点菜，回家做饭",
    "复习一下考试重点，把教程笔记整理出来",
    "客户反馈报表需要加一个筛选条件",
  ];
  const insert = db.prepare(
    "INSERT INTO ideas (user_id, content, category, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
  );
  for (const content of samples) {
    const cat = classify(content).category;
    insert.run(uid, content, cat, "inbox", now, now);
  }
  return true;
}
