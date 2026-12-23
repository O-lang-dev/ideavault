import { createApp } from "./app.js";
import { seed } from "./db.js";
import { config } from "./config.js";

if (config.seedOnStart) {
  const seeded = seed();
  console.log(seeded ? "[seed] 演示账号已创建" : "[seed] 已存在，跳过");
}

const app = createApp();
app.listen(config.port, "0.0.0.0", () => {
  console.log(`IdeaVault 已启动: http://localhost:${config.port}`);
  console.log(`健康检查: http://localhost:${config.port}/health`);
});
