import { test } from "node:test";
import assert from "node:assert/strict";
import { startServer, makeClient } from "./_setup.js";

async function register(base, username) {
  const c = makeClient(base);
  const r = await c.request("POST", "/api/auth/register", {
    username, password: "Pass@12345",
  });
  assert.equal(r.status, 201);
  return c;
}

test("灵感 CRUD：新建自动归类、改状态、删除", async () => {
  const { base, cleanup } = await startServer();
  try {
    const c = await register(base, "crud_user");
    const created = await c.request("POST", "/api/ideas", {
      content: "明天有一个项目会议要准备方案",
    });
    assert.equal(created.status, 201);
    assert.equal(created.data.category, "工作");
    const id = created.data.id;

    const patched = await c.request("PATCH", `/api/ideas/${id}`, { status: "done" });
    assert.equal(patched.status, 200);
    assert.equal(patched.data.status, "done");

    const del = await c.request("DELETE", `/api/ideas/${id}`);
    assert.equal(del.status, 200);
    const list = await c.request("GET", "/api/ideas");
    assert.equal(list.data.length, 0);
  } finally {
    await cleanup();
  }
});

test("数据隔离：用户 B 看不到也改不了用户 A 的灵感", async () => {
  const { base, cleanup } = await startServer();
  try {
    const a = await register(base, "user_a");
    const b = await register(base, "user_b");
    const created = await a.request("POST", "/api/ideas", { content: "A 的私密灵感" });
    const id = created.data.id;

    const bList = await b.request("GET", "/api/ideas");
    assert.equal(bList.data.length, 0);
    const bPatch = await b.request("PATCH", `/api/ideas/${id}`, { status: "done" });
    assert.equal(bPatch.status, 404);
    const bDelete = await b.request("DELETE", `/api/ideas/${id}`);
    assert.equal(bDelete.status, 404);
  } finally {
    await cleanup();
  }
});

test("搜索与按分类/状态筛选", async () => {
  const { base, cleanup } = await startServer();
  try {
    const c = await register(base, "filter_user");
    await c.request("POST", "/api/ideas", { content: "项目会议上线方案" });
    await c.request("POST", "/api/ideas", { content: "读书笔记复习教程" });
    const second = await c.request("POST", "/api/ideas", { content: "买菜做饭" });
    await c.request("PATCH", `/api/ideas/${second.data.id}`, { status: "archived" });

    const byQ = await c.request("GET", "/api/ideas?q=会议");
    assert.equal(byQ.data.length, 1);
    const byCat = await c.request("GET", "/api/ideas?category=学习");
    assert.equal(byCat.data.length, 1);
    const byStatus = await c.request("GET", "/api/ideas?status=archived");
    assert.equal(byStatus.data.length, 1);
  } finally {
    await cleanup();
  }
});

test("非法输入返回 400 且不写入", async () => {
  const { base, cleanup } = await startServer();
  try {
    const c = await register(base, "valid_user");
    assert.equal((await c.request("POST", "/api/ideas", { content: "" })).status, 400);
    assert.equal((await c.request("POST", "/api/ideas", { content: "x".repeat(501) })).status, 400);
    const list = await c.request("GET", "/api/ideas");
    assert.equal(list.data.length, 0);
  } finally {
    await cleanup();
  }
});
