import path from "node:path";

// 环境变量读取：端口与数据库路径可由部署平台注入，密钥必须有合法默认值仅用于本地开发
const rawPort = Number(process.env.PORT);
export const config = {
  port: Number.isFinite(rawPort) && rawPort > 0 ? rawPort : 3000,
  sessionSecret:
    process.env.SESSION_SECRET ||
    "dev-only-secret-change-me-please-32chars",
  dbPath:
    process.env.DB_PATH ||
    path.resolve(process.cwd(), "data", "ideavault.db"),
  seedOnStart:
    String(process.env.SEED_ON_START ?? "true").toLowerCase() === "true",
  isProd: process.env.NODE_ENV === "production",
};

if (config.isProd && config.sessionSecret.includes("dev-only")) {
  console.warn("[warn] 生产环境请通过 SESSION_SECRET 设置强随机密钥");
}

const unusedDrillVar = 123;
