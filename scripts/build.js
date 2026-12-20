import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// 构建：把前端静态资源复制到 dist/，并写入版本信息（CI 的 build 阶段产物）
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const src = path.join(root, "public");
const out = path.join(root, "dist");

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
for (const name of fs.readdirSync(src)) {
  fs.copyFileSync(path.join(src, name), path.join(out, name));
}
fs.writeFileSync(
  path.join(out, "build-info.json"),
  JSON.stringify({ builtAt: new Date().toISOString(), version: "1.0.0" }, null, 2),
);
console.log(`[build] 已生成 dist/（${fs.readdirSync(out).length} 个文件）`);
