import { test } from "node:test";
import assert from "node:assert/strict";
import { classify } from "../src/classify.js";

test("工作类关键词命中", () => {
  assert.equal(classify("明天的项目会议讨论上线方案").category, "工作");
  assert.equal(classify("客户反馈报表需要更新").keyword, "客户");
});

test("学习/生活/灵感类关键词命中", () => {
  assert.equal(classify("复习考试重点，整理读书笔记").category, "学习");
  assert.equal(classify("晚上买菜做饭").category, "生活");
  assert.equal(classify("突然有个创意点子").category, "灵感");
});

test("无关键词归入其他，优先级工作>学习", () => {
  assert.equal(classify("随便写点什么").category, "其他");
  assert.equal(classify("会议和笔记都要做").category, "工作");
  assert.equal(classify(null).category, "其他");
});
