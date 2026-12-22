#!/usr/bin/env node
// Lists what changed in the design files since a step last worked from them, or records that it now has.
//
//   node changes.mjs <repo root> <requirements|scenarios|stack|tasks>                  list the changes
//   node changes.mjs <repo root> <requirements|scenarios|stack|tasks> --done [key...]  record them (all, or those keys)
//
// A key is a requirement id (HOME-3), a section without ids (home.md > Data, stack.md > Skeleton) or a page
// (screens/home). The record is design/sync.json: a fingerprint per key and step, generated, to be committed.
// Exit code: 0 done, 1 wrong arguments or an unreadable record, 2 nothing to compare yet.

import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const STEPS = ['requirements', 'scenarios', 'stack', 'tasks'];
const REQUIREMENTS = 'design/requirements';
const RECORD = 'design/sync.json';
const ITEM = /^\s*[-*] \*\*([A-Z0-9][A-Z0-9._-]*-Q?\d+)\*\*/;
const HISTORY_LIMIT = 100;

const fail = (code, message) => {
  console.error(message);
  process.exit(code);
};

const [rootArgument, step, flag, ...keys] = process.argv.slice(2);
if (!STEPS.includes(step) || (flag !== undefined && flag !== '--done'))
  fail(1, `Usage: node changes.mjs <repo root> <${STEPS.join('|')}> [--done [key...]]`);
const root = resolve(rootArgument);

// Reflowed text and realigned tables are not changes.
const flat = (text) => text.replace(/-{3,}/g, '---').replace(/\s+/g, ' ').trim();
const fingerprint = (text) => createHash('sha256').update(flat(text)).digest('hex').slice(0, 10);

/** The items of a document: its requirements by id, and the rest of each section. */
const itemsOf = (file, content, splitDecisions = false) => {
  const items = new Map();
  let section = 'intro';
  let id = null;
  let fenced = false;
  const add = (key, line) => items.set(key, `${items.get(key) ?? ''}${line}\n`);
  for (const line of content.split(/\r?\n/)) {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    const heading = fenced ? null : /^(#{1,6}) (.+)/.exec(line);
    if (heading) {
      id = null;
      const level = heading[1].length;
      if (level === 2) section = heading[2].trim();
      // Each decision of the stack counts on its own.
      if (level === 3 && splitDecisions) section = `${section.split(' > ')[0]} > ${heading[2].trim()}`;
      continue;
    }
    const match = fenced ? null : ITEM.exec(line);
    if (match) id = match[1];
    // A requirement goes on until a blank line that no indented text follows, or the next bullet.
    else if (id && (/^[-*|] ?/.test(line) || (/^\S/.test(line) && items.get(id).endsWith('\n\n')))) id = null;
    if (id) add(id, line);
    else if (line.trim()) add(`${file} > ${section}`, line);
  }
  return items;
};

const requirementItems = (file, content) => {
  const items = itemsOf(file, content);
  for (const key of items.keys()) {
    // An answered question shows in the requirement it was about.
    if (/-Q\d+$/.test(key) || key.endsWith(' > Open questions')) items.delete(key);
    if (key.endsWith(' > Notes for the stack') && step !== 'stack') items.delete(key);
  }
  return items;
};

const list = (folder, pattern) =>
  existsSync(join(root, folder)) ? readdirSync(join(root, folder)).filter((name) => pattern.test(name)).sort() : [];
const read = (path) => readFileSync(join(root, path), 'utf8');

/** The designed pages: version a, without its styles (a color is not a requirement). */
const pageItems = () => {
  const items = new Map();
  const folders = [
    ['design/proposals', 'components'],
    ['design/proposals/screens', 'screens'],
    // A captured screen changes with the code that the tasks write.
    ...(step === 'tasks' ? [] : [['design/screens', 'screens']]),
  ];
  for (const [folder, kind] of folders)
    for (const name of list(folder, /^[a-z0-9-]+\.html$/)) {
      const key = `${kind}/${name.slice(0, -'.html'.length)}`;
      if (!items.has(key)) items.set(key, read(`${folder}/${name}`).replace(/<style\b[\s\S]*?<\/style>/gi, ''));
    }
  return items;
};

const current = new Map();
const addAll = (items) => items.forEach((text, key) => current.set(key, text));
if (step !== 'requirements') {
  const files = list(REQUIREMENTS, /\.md$/);
  if (files.length === 0) fail(2, `No requirements in ${REQUIREMENTS}.`);
  for (const file of files) addAll(requirementItems(file, read(`${REQUIREMENTS}/${file}`)));
}
if (step === 'tasks') {
  if (!existsSync(join(root, 'design/stack.md'))) fail(2, 'No design/stack.md.');
  addAll(itemsOf('stack.md', read('design/stack.md'), true));
}
if (step !== 'stack') addAll(pageItems());
if (current.size === 0) fail(2, 'No designed page in design/.');

let record = {};
if (existsSync(join(root, RECORD))) {
  try {
    record = JSON.parse(read(RECORD));
  } catch {
    fail(1, `${RECORD} is not valid JSON (a merge conflict?): fix it, or delete it to start again.`);
  }
}
const known = record[step] ?? null;

if (flag === '--done') {
  const unknown = keys.filter((key) => !current.has(key) && known?.[key] === undefined);
  if (unknown.length > 0) fail(1, `Unknown: ${unknown.join(', ')}`);
  const next = { ...(keys.length > 0 ? known : null) };
  for (const key of keys.length > 0 ? keys : current.keys()) {
    if (current.has(key)) next[key] = fingerprint(current.get(key));
    else delete next[key];
  }
  record[step] = Object.fromEntries(
    Object.entries(next).sort(([a], [b]) => a.localeCompare(b, 'en', { numeric: true })),
  );
  const ordered = Object.fromEntries(STEPS.filter((name) => record[name]).map((name) => [name, record[name]]));
  writeFileSync(join(root, RECORD), `${JSON.stringify(ordered, null, 2)}\n`);
  console.log(`Recorded for ${step}: ${keys.length > 0 ? keys.join(', ') : `${current.size} items`}.`);
  process.exit(0);
}

if (known === null) {
  console.log(`No record for ${step}: treat everything as new (${current.size} items).`);
  process.exit(0);
}

const added = [...current.keys()].filter((key) => known[key] === undefined);
const changed = [...current.keys()].filter(
  (key) => known[key] !== undefined && known[key] !== fingerprint(current.get(key)),
);
const removed = Object.keys(known).filter((key) => !current.has(key));

/** The recorded text of requirements, from the committed version that has the recorded fingerprint. */
const earlierTexts = (ids) => {
  const found = new Map();
  const git = (...args) =>
    execFileSync('git', ['-C', root, ...args], {
      encoding: 'utf8',
      maxBuffer: 64 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  try {
    const commits = git('log', `-${HISTORY_LIMIT}`, '--format=%H', '--', REQUIREMENTS).split('\n').filter(Boolean);
    for (const commit of commits) {
      if (found.size === ids.length) break;
      // "./" makes the path relative to the root given, which can be a folder of the repository.
      const files = git('ls-tree', '--name-only', commit, `${REQUIREMENTS}/`).split('\n');
      for (const file of files.filter((name) => name.endsWith('.md')))
        for (const [key, text] of itemsOf(file, git('show', `${commit}:./${file}`)))
          if (ids.includes(key) && !found.has(key) && fingerprint(text) === known[key]) found.set(key, flat(text));
    }
  } catch {
    // Not a git repository, or no commit yet.
  }
  return found;
};

const isId = (key) => /^[A-Z0-9][A-Z0-9._-]*-\d+$/.test(key);
const rewritten = [...changed, ...removed].filter(isId);
const before = rewritten.length > 0 ? earlierTexts(rewritten) : new Map();
const show = (label, all) => {
  for (const key of all) {
    console.log(`${label}  ${key}${/\*\(later\)\*/.test(isId(key) ? (current.get(key) ?? '') : '') ? ' (later)' : ''}`);
    if (label !== 'new    ' && isId(key)) console.log(`         was: ${before.get(key) ?? 'not in the git history'}`);
  }
};
show('new    ', added);
show('changed', changed);
show('removed', removed);
console.log(
  added.length + changed.length + removed.length === 0
    ? `Nothing changed for ${step}.`
    : `${added.length} new, ${changed.length} changed, ${removed.length} removed since the last record for ${step}.`,
);
