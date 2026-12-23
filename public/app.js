// 前端逻辑：鉴权 + 灵感 CRUD + 搜索筛选 + 实时分类预览
const $ = (id) => document.getElementById(id);
let mode = "login";
let toastTimer = null;

function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2000);
}

async function api(url, options = {}) {
  // 透传分享链接的查询参数（如 sharecode），保证后端接口可访问
  const fullUrl = url + (location.search || "");
  const res = await fetch(fullUrl, {
    credentials: "same-origin",
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options,
  });
  let data;
  try { data = await res.json(); } catch { data = {}; }
  if (!res.ok) throw new Error(data?.error?.message || `请求失败 (${res.status})`);
  return data;
}

// 本地关键词分类（与后端规则一致，仅作输入预览）
const RULES = [
  ["工作", ["会议", "项目", "需求", "上线", "客户", "方案", "报表", "迭代", "排期"]],
  ["学习", ["课程", "读书", "笔记", "考试", "论文", "复习", "教程", "练习", "背"]],
  ["生活", ["买", "做饭", "健身", "旅行", "快递", "房租", "医院", "超市", "打扫"]],
  ["灵感", ["想法", "创意", "点子", "突然", "如果", "设想", "脑洞", "假如", "灵感"]],
];
function previewClassify(text) {
  for (const [cat, kws] of RULES) {
    const hit = kws.find((k) => text.includes(k));
    if (hit) return `将归类为「${cat}」（命中：${hit}）`;
  }
  return "将归类为「其他」";
}

// ---- 鉴权视图 ----
function setMode(m) {
  mode = m;
  $("tab-login").classList.toggle("active", m === "login");
  $("tab-register").classList.toggle("active", m === "register");
  $("auth-submit").textContent = m === "login" ? "登录" : "注册";
  $("auth-error").textContent = "";
}
$("tab-login").addEventListener("click", () => setMode("login"));
$("tab-register").addEventListener("click", () => setMode("register"));

$("auth-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = $("auth-user").value.trim();
  const password = $("auth-pass").value;
  $("auth-error").textContent = "";
  try {
    await api(`/api/auth/${mode}`, {
      method: "POST",
      body: JSON.stringify({ username, password }),
    });
    showApp();
  } catch (err) {
    $("auth-error").textContent = err.message;
  }
});

$("logout-btn").addEventListener("click", async () => {
  await api("/api/auth/logout", { method: "POST" });
  $("app-view").classList.add("hidden");
  $("auth-view").classList.remove("hidden");
});

function showApp() {
  $("auth-view").classList.add("hidden");
  $("app-view").classList.remove("hidden");
  api("/api/auth/me").then((me) => { $("whoami").textContent = `@${me.username}`; });
  loadIdeas();
}

// ---- 灵感列表 ----
let ideas = [];
async function loadIdeas() {
  const q = $("search").value.trim();
  const category = $("filter-category").value;
  const status = $("filter-status").value;
  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (category) params.set("category", category);
  if (status) params.set("status", status);
  ideas = await api(`/api/ideas?${params}`);
  render();
}

function render() {
  const list = $("idea-list");
  list.innerHTML = "";
  $("empty").classList.toggle("hidden", ideas.length !== 0);
  for (const idea of ideas) {
    const card = document.createElement("div");
    card.className = `idea ${idea.status}`;
    const time = new Date(idea.created_at).toLocaleString("zh-CN", {
      month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
    });
    const statusLabel = { inbox: "待整理", done: "已完成", archived: "已归档" }[idea.status] || idea.status;
    const nextStatus = idea.status === "inbox" ? "done" : idea.status === "done" ? "archived" : "inbox";
    const nextLabel = { inbox: "↺ 待整理", done: "✓ 完成", archived: "↺ 归档" }[nextStatus];
    card.innerHTML = `
      <div class="idea-body">
        <div class="content"></div>
        <div class="meta">
          <span class="tag">${escapeHtml(idea.category)}</span>
          <span class="tag status">${statusLabel}</span>
          <span class="time">${time}</span>
        </div>
      </div>
      <div class="idea-actions">
        <button class="icon-btn" data-act="next">${nextLabel}</button>
        <button class="icon-btn del" data-act="del">删除</button>
      </div>`;
    card.querySelector(".content").textContent = idea.content;
    card.querySelector('[data-act="next"]').addEventListener("click", () => updateStatus(idea.id, nextStatus));
    card.querySelector('[data-act="del"]').addEventListener("click", () => removeIdea(idea.id));
    list.appendChild(card);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

async function updateStatus(id, status) {
  try {
    await api(`/api/ideas/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
    await loadIdeas();
  } catch (err) { toast(err.message); }
}
async function removeIdea(id) {
  if (!confirm("确定删除这条灵感？")) return;
  try {
    await api(`/api/ideas/${id}`, { method: "DELETE" });
    await loadIdeas();
  } catch (err) { toast(err.message); }
}

$("add-btn").addEventListener("click", async () => {
  const input = $("new-content");
  const content = input.value.trim();
  if (!content) { toast("先写点什么吧"); return; }
  try {
    await api("/api/ideas", { method: "POST", body: JSON.stringify({ content }) });
    input.value = "";
    $("classify-preview").textContent = "";
    await loadIdeas();
    toast("已记下 ✦");
  } catch (err) { toast(err.message); }
});

$("new-content").addEventListener("input", (e) => {
  $("classify-preview").textContent = e.target.value.trim() ? previewClassify(e.target.value) : "";
});

let searchTimer = null;
$("search").addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(loadIdeas, 200);
});
$("filter-category").addEventListener("change", loadIdeas);
$("filter-status").addEventListener("change", loadIdeas);

// 启动：已登录则直接进入
api("/api/auth/me").then(showApp).catch(() => {});
