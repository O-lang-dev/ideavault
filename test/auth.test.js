import { test } from "node:test";
import assert from "node:assert/strict";
import { startServer, makeClient } from "./_setup.js";

test("健康检查返回 ok", async () => {
  const { base, cleanup } = await startServer();
  try {
    const res = await fetch(`${base}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "ok");
  } finally {
    await cleanup();
  }
});

test("注册 → 登录态 → me 返回当前用户", async () => {
  const { base, cleanup } = await startServer();
  try {
    const c = makeClient(base);
    const reg = await c.request("POST", "/api/auth/register", {
      username: "alice", password: "Pass@12345",
    });
    assert.equal(reg.status, 201);
    assert.equal(reg.data.username, "alice");

    const me = await c.request("GET", "/api/auth/me");
    assert.equal(me.status, 200);
    assert.equal(me.data.username, "alice");

    const logout = await c.request("POST", "/api/auth/logout");
    assert.equal(logout.status, 200);
    const me2 = await c.request("GET", "/api/auth/me");
    assert.equal(me2.status, 401);
  } finally {
    await cleanup();
  }
});

test("弱密码、非法用户名、重复用户名被拒绝", async () => {
  const { base, cleanup } = await startServer();
  try {
    const c = makeClient(base);
    assert.equal((await c.request("POST", "/api/auth/register", { username: "ab", password: "Pass@12345" })).status, 400);
    assert.equal((await c.request("POST", "/api/auth/register", { username: "bob", password: "123" })).status, 400);
    await c.request("POST", "/api/auth/register", { username: "bob", password: "Pass@12345" });
    assert.equal((await c.request("POST", "/api/auth/register", { username: "bob", password: "Pass@12345" })).status, 409);
  } finally {
    await cleanup();
  }
});

test("错误密码无法登录", async () => {
  const { base, cleanup } = await startServer();
  try {
    const c = makeClient(base);
    await c.request("POST", "/api/auth/register", { username: "carol", password: "Pass@12345" });
    const bad = await c.request("POST", "/api/auth/login", { username: "carol", password: "wrongpass" });
    assert.equal(bad.status, 401);
  } finally {
    await cleanup();
  }
});
