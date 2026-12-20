import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// 每个测试进程使用独立临时数据库，避免污染真实数据
const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "ideavault-test-"));
process.env.DB_PATH = path.join(tmpDir, "test.db");
process.env.SEED_ON_START = "false";
process.env.NODE_ENV = "test";

const { createApp } = await import("../src/app.js");
const { seed } = await import("../src/db.js");

export async function startServer() {
  seed();
  const app = createApp();
  const server = await new Promise((resolve) => {
    const s = app.listen(0, () => resolve(s));
  });
  const address = server.address();
  const base = `http://127.0.0.1:${address.port}`;
  return { server, base, cleanup: () => new Promise((r) => server.close(r)) };
}

// 轻量 Cookie Jar：从 set-cookie 提取并回传
export function makeClient(base) {
  let cookie = "";
  return {
    async request(method, urlPath, body) {
      const headers = {};
      if (body !== undefined) headers["Content-Type"] = "application/json";
      if (cookie) headers["Cookie"] = cookie;
      const res = await fetch(`${base}${urlPath}`, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
      const setCookie = res.headers.get("set-cookie");
      if (setCookie) {
        const kv = setCookie.split(";")[0];
        if (kv.startsWith("ideavault_session=")) {
          // 修复：空值（Max-Age=0 登出）时清空本地 Cookie，否则登出后仍带旧会话
          cookie = kv.slice("ideavault_session=".length) ? kv : "";
        }
      }
      let data;
      try { data = await res.json(); } catch { data = null; }
      return { status: res.status, data };
    },
  };
}
