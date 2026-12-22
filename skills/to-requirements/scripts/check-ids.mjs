#!/usr/bin/env node
// Checks the requirement ids of design/requirements/*.md, and the ones design/stack.md cites.
//
//   node check-ids.mjs [repo root, default: current directory]
//
// Reports ids defined twice, defined in the wrong file, or cited but not defined, then prints the next free
// number of each prefix. Ids that were removed are read from the git history, so their numbers are not reused.
// Exit code: 0 nothing wrong, 1 problems found, 2 no requirements.

import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? '.');
const folder = 'design/requirements';
const DEFINITION = /^\s*[-*] \*\*([A-Z0-9][A-Z0-9._-]*)-(Q?)(\d+)\*\*/;

const prefixOf = (file) => (file === 'global.md' ? 'APP' : file.replace(/\.md$/, '').toUpperCase());

const readHistory = () => {
  try {
    const args = ['-C', root, 'log', '--format=', '--no-color', '--no-ext-diff', '--no-renames', '-p', '--', folder];
    return execFileSync('git', args, {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
      stdio: ['ignore', 'pipe', 'ignore'],
    });
  } catch {
    return null; // not a git repository, or no commit yet
  }
};

const files = existsSync(join(root, folder))
  ? readdirSync(join(root, folder))
      .filter((name) => name.endsWith('.md'))
      .sort()
  : [];
if (files.length === 0) {
  console.error(`No requirements in ${folder}.`);
  process.exit(2);
}

const problems = [];
const defined = new Map(); // id -> where it is defined
const highest = new Map(); // "HOME-" or "HOME-Q" -> highest number ever used
const prefixes = new Set(files.map(prefixOf));

const remember = (prefix, question, number) => {
  const series = `${prefix}-${question}`;
  highest.set(series, Math.max(highest.get(series) ?? 0, Number(number)));
};

const documents = files.map((name) => ({
  path: `${folder}/${name}`,
  prefix: prefixOf(name),
  lines: readFileSync(join(root, folder, name), 'utf8').split(/\r?\n/),
}));

for (const { path, prefix, lines } of documents) {
  lines.forEach((line, index) => {
    const match = DEFINITION.exec(line);
    if (!match) return;
    const id = `${match[1]}-${match[2]}${match[3]}`;
    const where = `${path}:${index + 1}`;
    if (defined.has(id)) problems.push(`${where}: ${id} is already defined at ${defined.get(id)}`);
    else defined.set(id, where);
    if (match[1] !== prefix) problems.push(`${where}: ${id} should start with ${prefix}-`);
    prefixes.add(match[1]);
    remember(match[1], match[2], match[3]);
  });
}

const history = readHistory();
const past = new Set();
for (const line of (history ?? '').split('\n')) {
  const match = line.startsWith('+') ? DEFINITION.exec(line.slice(1)) : null;
  if (!match) continue;
  past.add(`${match[1]}-${match[2]}${match[3]}`);
  prefixes.add(match[1]);
  remember(match[1], match[2], match[3]);
}

if (existsSync(join(root, 'design/stack.md'))) {
  const lines = readFileSync(join(root, 'design/stack.md'), 'utf8').split(/\r?\n/);
  documents.push({ path: 'design/stack.md', lines });
}

const names = [...prefixes].map((prefix) => prefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
const citation = new RegExp(`(?<![A-Za-z0-9_-])(?:${names.join('|')})-Q?\\d+(?![A-Za-z0-9])`, 'g');
for (const { path, lines } of documents) {
  lines.forEach((line, index) => {
    for (const id of new Set(line.match(citation) ?? [])) {
      if (defined.has(id)) continue;
      problems.push(`${path}:${index + 1}: ${id} is cited but ${past.has(id) ? 'was removed' : 'not defined'}`);
    }
  });
}

for (const problem of problems) console.log(problem);
console.log(`${defined.size} ids in ${files.length} files, ${problems.length} problem(s).`);
const next = [...highest].sort(([a], [b]) => a.localeCompare(b)).map(([series, number]) => `${series}${number + 1}`);
if (next.length > 0) console.log(`Next free: ${next.join(', ')}`);
if (history === null) console.log('No git history: removed ids are unknown.');
process.exit(problems.length > 0 ? 1 : 0);
