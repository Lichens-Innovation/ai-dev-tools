#!/usr/bin/env node
// Prints the size of each part of a session start captured by capture-prompt.sh.
// Usage: node measure-prompt.mjs <capture-dir>
// Parts are estimated from text length, scaled to the exact input total when the response has it.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const dir = process.argv[2];
if (!dir) {
  console.error("usage: measure-prompt.mjs <capture-dir>");
  process.exit(2);
}

const load = (suffix) =>
  readdirSync(dir)
    .filter((f) => f.endsWith(suffix))
    .map((f) => ({ time: statSync(join(dir, f)).mtimeMs, body: JSON.parse(readFileSync(join(dir, f), "utf8")) }))
    .sort((a, b) => a.time - b.time)
    .map((f) => f.body);

// The main session is the first request that carries tools (title or helper requests have none).
const requests = load(".request.json");
const req = requests.find((r) => r.tools?.length) ?? requests[0];
if (!req) {
  console.error(`no *.request.json in ${dir}`);
  process.exit(1);
}

const blocks = (c) => (typeof c === "string" ? [c] : (c ?? []).map((b) => b.text ?? JSON.stringify(b)));
const parts = new Map();
const add = (name, text) => text && parts.set(name, (parts.get(name) ?? 0) + text.length);

blocks(req.system).forEach((t) => add("System prompt", t));
(req.tools ?? []).forEach((t) => add("Tools", JSON.stringify(t)));

const MARKS = [
  ["Codebase and user instructions are shown", "CLAUDE.md and rules"],
  ["As you answer the user's questions", "Email and git status"],
  ["Attribution for git commits", "Attribution"],
  ["## Bash command sandbox", "Sandbox description"],
  ["# Environment\n", "Environment"],
  ["The following deferred tools", "Deferred tools and MCP"],
  ["Available agent types", "Agent list"],
  ["The following skills are available", "Skill list"],
];
for (const text of req.messages.flatMap((m) => blocks(m.content))) {
  const found = MARKS.map(([mark, name]) => ({ name, at: text.indexOf(mark) }))
    .filter((m) => m.at >= 0)
    .sort((a, b) => a.at - b.at);
  if (!found.length) add("Other", text);
  found.forEach((m, i) => add(m.name, text.slice(i ? m.at : 0, found[i + 1]?.at)));
}

const chars = [...parts.values()].reduce((n, c) => n + c, 0);
const usage = requests.length === 1 ? load(".response.json")[0]?.usage : undefined;
const exact = usage && usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) + (usage.cache_read_input_tokens ?? 0);
const total = exact || Math.round(chars / 4);
const line = (n, name) => console.log(`${String(n).padStart(7)}  ${String(Math.round((n / total) * 100)).padStart(3)}%  ${name}`);

console.log(`model ${req.model}, ${total} input tokens (${exact ? "exact total, estimated split" : "estimated"})\n`);
[...parts].sort((a, b) => b[1] - a[1]).forEach(([name, c]) => line(Math.round((c / chars) * total), name));
console.log("\nTools:");
(req.tools ?? [])
  .map((t) => [t.name ?? t.type, Math.round((JSON.stringify(t).length / chars) * total)])
  .sort((a, b) => b[1] - a[1])
  .forEach(([name, n]) => line(n, name));
