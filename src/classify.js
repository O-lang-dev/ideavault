// 本地关键词智能归类：确定性规则，无需外部 AI，结果可测试
const RULES = [
  {
    category: "工作",
    keywords: ["会议", "项目", "需求", "上线", "客户", "方案", "报表", "迭代", "排期"],
  },
  {
    category: "学习",
    keywords: ["课程", "读书", "笔记", "考试", "论文", "复习", "教程", "练习", "背"],
  },
  {
    category: "生活",
    keywords: ["买", "做饭", "健身", "旅行", "快递", "房租", "医院", "超市", "打扫"],
  },
  {
    category: "灵感",
    keywords: ["想法", "创意", "点子", "突然", "如果", "设想", "脑洞", "假如", "灵感"],
  },
];

export function classify(content) {
  const text = String(content ?? "");
  for (const rule of RULES) {
    const hit = rule.keywords.find((kw) => text.includes(kw));
    if (hit) return { category: rule.category, keyword: hit };
  }
  return { category: "其他", keyword: null };
}

export const CATEGORIES = ["工作", "学习", "生活", "灵感", "其他"];
export const STATUSES = ["inbox", "done", "archived"];
