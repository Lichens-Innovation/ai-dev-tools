#!/usr/bin/env node
// Checks design/scenarios/*.json: the format the studio accepts, the pages, and the requirement ids they cover.
//
//   node check-scenarios.mjs [repo root, default: current directory]
//
// It does not run the selectors: that needs a browser, and the studio names the ones that match nothing.
// The format is the one of apps/design-studio/src/scenario/scenario.ts: keep them in step.
// Exit code: 0 nothing wrong, 1 problems found, 2 no scenarios.

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const root = resolve(process.argv[2] ?? '.');
const folder = 'design/scenarios';
const KEBAB = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DEFINITION = /^\s*[-*] \*\*([A-Z0-9][A-Z0-9._-]*-\d+)\*\*(.*)/;

const list = (dir, extension) =>
  existsSync(join(root, dir))
    ? readdirSync(join(root, dir))
        .filter((name) => name.endsWith(extension))
        .sort()
    : [];

const START = '_start.json'; // the calm start: changes by screen, before every scenario
const files = list(folder, '.json').filter((name) => name !== START);
if (files.length === 0) {
  console.error(`No scenarios in ${folder}.`);
  process.exit(2);
}

const requirements = new Map(); // id -> whether it waits for later
for (const name of list('design/requirements', '.md')) {
  for (const line of readFileSync(join(root, 'design/requirements', name), 'utf8').split(/\r?\n/)) {
    const match = DEFINITION.exec(line);
    if (match) requirements.set(match[1], /^\s*\*\(later\)\*/.test(match[2]));
  }
}

const pages = new Map();
const pageSource = (name) => {
  if (!pages.has(name)) {
    const path = [`design/proposals/screens/${name}.html`, `design/screens/${name}.html`]
      .map((file) => join(root, file))
      .find(existsSync);
    pages.set(name, path ? readFileSync(path, 'utf8') : null);
  }
  return pages.get(name);
};

const isObject = (value) => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value) => typeof value === 'string' && value.length > 0;

const checks = (report) => {
  const keys = (value, allowed, where) => {
    for (const key of Object.keys(value)) if (!allowed.includes(key)) report(`${where}unknown key "${key}"`);
  };
  const strings = (value, names, where) => {
    for (const name of names)
      if (value[name] !== undefined && typeof value[name] !== 'string') report(`${where}"${name}" must be text`);
  };
  const changes = (value, where) => {
    if (!Array.isArray(value)) return report(`${where}"changes" must be a list`);
    for (const change of value) {
      if (!isObject(change) || !isText(change.select)) {
        report(`${where}a change needs "select"`);
        continue;
      }
      const at = `${where}${change.select}: `;
      keys(change, ['select', 'text', 'html', 'append', 'attributes', 'remove'], at);
      strings(change, ['text', 'html', 'append'], at);
      if (!['text', 'html', 'append', 'attributes', 'remove'].some((key) => change[key] !== undefined))
        report(`${at}changes nothing`);
      if (change.remove !== undefined && change.remove !== true) report(`${at}"remove" can only be true`);
      const { attributes } = change;
      if (
        attributes !== undefined &&
        !(isObject(attributes) && Object.values(attributes).every((v) => v === null || typeof v === 'string'))
      )
        report(`${at}"attributes" must be text or null`);
    }
  };
  return { keys, strings, changes };
};

const checkStart = (start, report) => {
  if (!isObject(start)) return report('must be an object');
  for (const [page, value] of Object.entries(start)) {
    if (!KEBAB.test(page) || pageSource(page) === null) report(`no designed screen "${page}"`);
    checks(report).changes(value, `${page}: `);
  }
};

const checkScenario = (scenario, report, start) => {
  const { keys, strings, changes } = checks(report);

  if (!isObject(scenario)) return report('must be an object');
  keys(scenario, ['title', 'covers', 'steps'], '');
  if (!isText(scenario.title)) report('"title" is missing');

  const covers = Array.isArray(scenario.covers) ? scenario.covers : [];
  if (covers.length === 0) report('"covers" must list the requirements it plays');
  for (const id of covers) {
    if (!requirements.has(id)) report(`${id} is not a requirement`);
    else if (requirements.get(id)) report(`${id} is marked (later)`);
  }

  if (!Array.isArray(scenario.steps) || scenario.steps.length === 0) return report('"steps" is missing');
  scenario.steps.forEach((step, index) => {
    const where = `step ${index + 1}: `;
    if (!isObject(step)) return report(`${where}must be an object`);
    keys(step, ['page', 'text', 'when', 'at', 'undesigned', 'changes'], where);
    strings(step, ['at', 'undesigned'], where);
    if (!isText(step.text)) report(`${where}"text" is missing`);

    const source = isText(step.page) && KEBAB.test(step.page) ? pageSource(step.page) : null;
    if (source === null) report(`${where}no designed screen "${step.page}"`);

    if (step.when !== undefined) {
      if (!isObject(step.when) || !isText(step.when.click) || !isText(step.when.say))
        report(`${where}"when" needs "click" and "say"`);
      else keys(step.when, ['click', 'say'], where);
      if (index === 0) report(`${where}the first step cannot wait for a click`);
    }

    if (step.changes !== undefined) changes(step.changes, where);

    if (isText(step.at) && source !== null) {
      const added = [
        { page: step.page, changes: isObject(start) ? start[step.page] : null },
        ...scenario.steps.slice(0, index + 1),
      ]
        .filter((other) => other?.page === step.page && Array.isArray(other.changes))
        .flatMap((other) => other.changes.flatMap((c) => [c?.html, c?.append, c?.attributes?.id && `id="${c.attributes.id}"`]));
      const found = [source, ...added].some((html) =>
        [`id="${step.at}"`, `id='${step.at}'`].some((id) => typeof html === 'string' && html.includes(id)),
      );
      if (!found) report(`${where}no element with the id "${step.at}" on ${step.page}`);
    }
  });
};

let problems = 0;
const reporter = (name) => (message) => {
  problems += 1;
  console.log(`${folder}/${name}: ${message}`);
};
const read = (name, report) => {
  try {
    return JSON.parse(readFileSync(join(root, folder, name), 'utf8'));
  } catch (error) {
    report(`cannot be read: ${error.message}`);
    return undefined;
  }
};

let start;
if (existsSync(join(root, folder, START))) {
  const report = reporter(START);
  start = read(START, report);
  if (start !== undefined) checkStart(start, report);
}
for (const name of files) {
  const report = reporter(name);
  if (!KEBAB.test(name.replace(/\.json$/, ''))) report('the file name must be kebab-case');
  const scenario = read(name, report);
  if (scenario !== undefined) checkScenario(scenario, report, start);
}
console.log(`${files.length} scenarios, ${problems} problem(s). Selectors were not checked.`);
process.exit(problems > 0 ? 1 : 0);
