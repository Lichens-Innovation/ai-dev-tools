import { execFile } from 'node:child_process'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { openProject } from '../src/server/design-project'
import type { DesignEvent, DesignProject } from '../src/server/design-project'
import { FIXTURE, tempProject } from './helpers'

const run = promisify(execFile)

let root: string
let cleanup: () => Promise<void>
let project: DesignProject

beforeEach(async () => {
  ;({ root, cleanup } = await tempProject())
  project = openProject(root)
})

afterEach(async () => {
  await project.close()
  await cleanup()
})

const button = { kind: 'component', name: 'button' } as const
const home = { kind: 'screen', name: 'home' } as const
const text = (file: string) => readFile(path.join(root, file), 'utf8')

describe('pages: list and read', () => {
  it('lists reference pages with their proposal state', async () => {
    const pages = await project.pages.list()
    expect(pages.map((p) => [p.kind, p.name, p.hasProposal])).toEqual([
      ['component', 'button', false],
      ['screen', 'home', false],
    ])
    expect(pages[0]?.referenceHash).toMatch(/^[0-9a-f]{64}$/)
    expect(pages[0]?.proposalHash).toBeNull()
  })

  it('reads a reference and rejects a missing proposal', async () => {
    const { html, hash } = await project.pages.read(button, 'reference')
    expect(html).toContain('../assets/project.css')
    expect(hash).toMatch(/^[0-9a-f]{64}$/)
    await expect(project.pages.read(button, 'proposal')).rejects.toMatchObject({
      code: 'NotFound',
    })
    await expect(
      project.pages.read({ kind: 'component', name: 'nope' }, 'reference'),
    ).rejects.toMatchObject({
      code: 'NotFound',
    })
  })
})

describe('pages: proposals', () => {
  it('creates a proposal as a copy of the reference, once', async () => {
    const { hash } = await project.pages.createProposal(button)
    expect(await text('design/proposals/button.html')).toBe(
      await text('design/components/button.html'),
    )
    expect((await project.pages.read(button, 'proposal')).hash).toBe(hash)
    await expect(project.pages.createProposal(button)).rejects.toMatchObject({
      code: 'Conflict',
    })
    expect((await project.pages.list())[0]).toMatchObject({
      hasProposal: true,
      proposalHash: hash,
    })
  })

  it('rebases asset links of a screen proposal one directory deeper', async () => {
    await project.pages.createProposal(home)
    const html = await text('design/proposals/screens/home.html')
    expect(html).toContain('../../assets/project.css')
    expect(html).not.toContain('"../assets/')
  })

  it('saves a proposal against the current hash', async () => {
    const created = await project.pages.createProposal(button)
    const html = (await text('design/proposals/button.html')).replace(
      'Save',
      'Save changes',
    )
    const saved = await project.pages.saveProposal(button, html, created.hash)
    expect(saved.hash).not.toBe(created.hash)
    expect(await text('design/proposals/button.html')).toBe(html)
  })

  it('fails with Conflict on a stale baseHash and keeps the file', async () => {
    const created = await project.pages.createProposal(button)
    const first = (await text('design/proposals/button.html')).replace(
      'Save',
      'One',
    )
    await project.pages.saveProposal(button, first, created.hash)
    await expect(
      project.pages.saveProposal(button, '<p>two</p>', created.hash),
    ).rejects.toMatchObject({
      code: 'Conflict',
    })
    expect(await text('design/proposals/button.html')).toBe(first)
  })

  it('never writes a reference, and saving without a proposal is NotFound', async () => {
    const before = await text('design/components/button.html')
    await expect(
      project.pages.saveProposal(button, '<p>x</p>', 'abc'),
    ).rejects.toMatchObject({ code: 'NotFound' })
    await project.pages.createProposal(button)
    const current = await project.pages.read(button, 'proposal')
    await project.pages.saveProposal(button, current.html + '\n', current.hash)
    expect(await text('design/components/button.html')).toBe(before)
  })

  it.each([
    '../components/button',
    'proposals/button',
    'button.html',
    '..',
    'Button',
    'a/b',
    '',
  ])('rejects the path-like name %j', async (name) => {
    const ref = { kind: 'component' as const, name }
    await expect(project.pages.read(ref, 'reference')).rejects.toMatchObject({
      code: 'Invalid',
    })
    await expect(project.pages.createProposal(ref)).rejects.toMatchObject({
      code: 'Invalid',
    })
    await expect(
      project.pages.saveProposal(ref, '<p/>', 'x'),
    ).rejects.toMatchObject({ code: 'Invalid' })
  })

  it.each([
    '<link rel="stylesheet" href="https://cdn.example.com/x.css">',
    '<link rel="stylesheet" href="../../secrets.css">',
    '<img src="/etc/passwd">',
    '<img src="../components/button.html">',
    '<style>@import "../x.css"; body { background: url(../../x.png) }</style>',
    '<img srcset="../assets/a.png 1x, http://evil/b.png 2x">',
  ])('rejects HTML loading outside design/assets: %s', async (snippet) => {
    const { hash } = await project.pages.createProposal(button)
    const before = await text('design/proposals/button.html')
    await expect(
      project.pages.saveProposal(button, `<html>${snippet}</html>`, hash),
    ).rejects.toMatchObject({
      code: 'Invalid',
    })
    expect(await text('design/proposals/button.html')).toBe(before)
  })

  it('accepts assets, data URIs and fragments', async () => {
    const { hash } = await project.pages.createProposal(button)
    const html =
      '<link rel="stylesheet" href="../assets/project.css"><img src="../assets/a1b2.png"><img src="data:image/png;base64,AAAA"><a href="#top">top</a><style>.x{background:url(../assets/f.woff2)}</style>'
    await expect(
      project.pages.saveProposal(button, html, hash),
    ).resolves.toBeDefined()
  })
})

describe('palette', () => {
  it('ships the plugin palette.ts byte for byte in the fixture', async () => {
    const plugin = path.resolve(
      FIXTURE,
      '../../../../../plugins/design-studio/skills/design-palette/scripts/palette.ts',
    )
    expect(
      await readFile(path.join(FIXTURE, 'theme/scripts/palette.ts'), 'utf8'),
    ).toBe(await readFile(plugin, 'utf8'))
  })

  it('reads inputs, tokens, namespace and audit', async () => {
    const state = await project.palette.read()
    expect(state.inputs.primary).toEqual({ lm: '#401f3e', dm: '#8a5585' })
    expect(state.tokens['spacing-md']).toBe('1rem')
    expect(state.namespace).toBe('demo')
    expect(state.overrides).toEqual({})
    expect(state.audit.length).toBeGreaterThan(0)
    expect(state.hash).toMatch(/^[0-9a-f]{64}$/)
  })

  it('writes outputs identical to running palette.ts on the same inputs', async () => {
    const state = await project.palette.read()
    const draft = {
      inputs: { ...state.inputs, primary: { lm: '#1d4ed8', dm: '#93b4ff' } },
      tokens: { ...state.tokens, 'spacing-md': '1.25rem' },
      overrides: { link: 'info-text' },
    }
    const { written, audit } = await project.palette.save(draft, state.hash)
    expect(written).toEqual([
      'theme/theme.inputs.css',
      'theme/generated/theme.css',
      'theme/generated/scheme.css',
      'theme/generated/tailwind.css',
      'theme/generated/palette.json',
    ])
    expect(audit.length).toBeGreaterThan(0)

    // The same inputs file, run through the project's own script from a second copy of the project.
    const other = await tempProject()
    try {
      await writeFile(
        path.join(other.root, 'theme/theme.inputs.css'),
        await text('theme/theme.inputs.css'),
      )
      await run(
        'node',
        [
          'theme/scripts/palette.ts',
          'theme/theme.inputs.css',
          '--theme',
          'theme/generated/theme.css',
          '--scheme',
          'theme/generated/scheme.css',
          '--mobile',
          'theme/generated/tailwind.css',
          '--json',
          'theme/generated/palette.json',
          '--namespace',
          'demo',
        ],
        { cwd: other.root },
      )
      for (const file of written.filter((f) => f.includes('generated/'))) {
        expect(await text(file), file).toBe(
          await readFile(path.join(other.root, file), 'utf8'),
        )
      }
    } finally {
      await other.cleanup()
    }

    const after = await project.palette.read()
    expect(after.inputs.primary).toEqual({ lm: '#1d4ed8', dm: '#93b4ff' })
    expect(after.tokens['spacing-md']).toBe('1.25rem')
    expect(after.overrides).toEqual({ link: 'info-text' })
  })

  it('fails with Conflict on a stale hash, Invalid on bad values', async () => {
    const state = await project.palette.read()
    const draft = {
      inputs: state.inputs,
      tokens: state.tokens,
      overrides: state.overrides,
    }
    await expect(project.palette.save(draft, 'stale')).rejects.toMatchObject({
      code: 'Conflict',
    })
    await expect(
      project.palette.save(
        {
          ...draft,
          inputs: { ...state.inputs, primary: { lm: 'red', dm: '#fff' } },
        },
        state.hash,
      ),
    ).rejects.toMatchObject({ code: 'Invalid' })
    await expect(
      project.palette.save(
        { ...draft, tokens: { 'spacing-md': '1rem; color: red' } },
        state.hash,
      ),
    ).rejects.toMatchObject({ code: 'Invalid' })
    await expect(
      project.palette.save(
        { ...draft, overrides: { primary: 'info' } },
        state.hash,
      ),
    ).rejects.toMatchObject({ code: 'Invalid' })
  })
})

describe('palette preview', () => {
  it('computes the theme, resolved tokens and references of a draft without writing', async () => {
    const state = await project.palette.read()
    const before = state.hash
    const draft = {
      inputs: { ...state.inputs, primary: { lm: '#1d4ed8', dm: '#93b4ff' } },
      tokens: { ...state.tokens, 'spacing-md': '1.25rem' },
      overrides: { link: 'info-text' },
    }
    const preview = await project.palette.preview(draft)
    expect(preview.css).toContain('--primary-lm: #1d4ed8;')
    expect(preview.css).toContain('--spacing-md: 1.25rem;')
    expect(preview.css).toContain('light-dark(')
    expect(preview.brand).toEqual(['primary', 'secondary'])
    expect(preview.status).toEqual(['info', 'danger', 'success', 'warning'])
    expect(preview.refs.light.link).toBe('info-text')
    expect(preview.autoRefs.light.link).toBe('primary-text')
    expect(preview.refs.light['bg-hover']).toBe('bg-faint')
    expect(preview.overridable).toContain('link')
    expect(preview.tokens.find((t) => t.name === 'primary')).toMatchObject({
      light: '#1d4ed8',
      dark: '#93b4ff',
    })
    expect(preview.classes?.text.length).toBeGreaterThan(0)
    expect(preview.exports.mobile).toContain('@import "tailwindcss"')
    expect((await project.palette.read()).hash).toBe(before)
  })

  it('ignores overrides the engine refuses and says why', async () => {
    const state = await project.palette.read()
    const preview = await project.palette.preview({
      inputs: state.inputs,
      tokens: state.tokens,
      overrides: { primary: 'info' },
    })
    expect(preview.overrideErrors.length).toBeGreaterThan(0)
    expect(preview.refs.light.primary).toBeUndefined()
  })

  it('rejects a draft that is not valid', async () => {
    const state = await project.palette.read()
    await expect(
      project.palette.preview({
        inputs: { ...state.inputs, primary: { lm: 'red', dm: '#fff' } },
        tokens: state.tokens,
        overrides: {},
      }),
    ).rejects.toMatchObject({ code: 'Invalid' })
  })
})

describe('name', () => {
  const write = (file: string, content: string) =>
    writeFile(path.join(root, file), content)

  it('is null when nothing names the app', async () => {
    expect(await project.name()).toBeNull()
  })

  it('is the manifest name, else the package name without its scope', async () => {
    await write('package.json', '{ "name": "@acme/shop" }')
    expect(await project.name()).toBe('shop')
    await write('design.manifest.json', '{ "name": " Acme Shop " }')
    expect(await project.name()).toBe('Acme Shop')
  })

  it('survives a broken manifest', async () => {
    await write('package.json', '{ "name": "shop" }')
    await write('design.manifest.json', '{')
    expect(await project.name()).toBe('shop')
  })
})

describe('docs', () => {
  it('has neither requirements nor a stack at first', async () => {
    expect(await project.docs.requirements()).toEqual([])
    expect(await project.docs.routes()).toEqual([])
    expect(await project.docs.stack()).toBeNull()
  })

  it('reads the route of each screen from the global requirements', async () => {
    const dir = path.join(root, 'design/requirements')
    await mkdir(dir)
    await writeFile(
      path.join(dir, 'global.md'),
      '| [Home](../proposals/screens/home.html) | `/` | The start |',
    )
    expect(await project.docs.routes()).toEqual([{ page: 'home', route: '/' }])
  })

  it('reads the requirements, the global file first, and the stack', async () => {
    const dir = path.join(root, 'design/requirements')
    await mkdir(dir)
    await writeFile(path.join(dir, 'home.md'), '# Home')
    await writeFile(path.join(dir, 'costs.md'), '# Costs')
    await writeFile(path.join(dir, 'global.md'), '# App')
    await writeFile(path.join(dir, 'Not a page.md'), 'ignored')
    await writeFile(path.join(dir, 'notes.txt'), 'ignored')
    await writeFile(path.join(root, 'design/stack.md'), '# Stack')
    expect(await project.docs.requirements()).toEqual([
      { name: 'global', markdown: '# App' },
      { name: 'costs', markdown: '# Costs' },
      { name: 'home', markdown: '# Home' },
    ])
    expect(await project.docs.stack()).toBe('# Stack')
  })

  it('reads the scenarios by name, a broken one with its error', async () => {
    expect(await project.docs.scenarios()).toEqual([])
    const dir = path.join(root, 'design/scenarios')
    await mkdir(dir)
    await writeFile(path.join(dir, 'b-broken.json'), '{')
    await writeFile(path.join(dir, 'notes.md'), 'ignored')
    await writeFile(
      path.join(dir, 'a-alarm.json'),
      JSON.stringify({ title: 'T', steps: [{ page: 'home', text: 'x' }] }),
    )
    expect(await project.docs.scenarios()).toMatchObject([
      { name: 'a-alarm', scenario: { title: 'T' }, error: null },
      { name: 'b-broken', scenario: null, error: expect.any(String) },
    ])
  })

  it('reads the calm start apart from the scenarios', async () => {
    expect(await project.docs.calmStart()).toEqual({ start: {}, error: null })
    const dir = path.join(root, 'design/scenarios')
    await mkdir(dir)
    const start = { home: [{ select: '.alarms', text: '0' }] }
    await writeFile(path.join(dir, '_start.json'), JSON.stringify(start))
    expect(await project.docs.calmStart()).toEqual({ start, error: null })
    expect(await project.docs.scenarios()).toEqual([])
  })

  it('emits when the calm start is written', async () => {
    const events: DesignEvent[] = []
    await mkdir(path.join(root, 'design/scenarios'))
    project.watch((e) => events.push(e))
    await project.watching()
    await writeFile(path.join(root, 'design/scenarios/_start.json'), '{}')
    await expect.poll(() => events.length, { timeout: 5000 }).toBe(1)
    expect(events[0]).toMatchObject({ doc: 'scenario', name: '_start' })
  })

  it('emits when a scenario is written', async () => {
    const events: DesignEvent[] = []
    await mkdir(path.join(root, 'design/scenarios'))
    project.watch((e) => events.push(e))
    await project.watching()
    await writeFile(path.join(root, 'design/scenarios/alarm.json'), '{}')
    await expect.poll(() => events.length, { timeout: 5000 }).toBe(1)
    expect(events[0]).toMatchObject({ doc: 'scenario', name: 'alarm' })
  })

  it('emits when a document is written or deleted', async () => {
    const events: DesignEvent[] = []
    project.watch((e) => events.push(e))
    await project.watching()
    const file = path.join(root, 'design/stack.md')
    await writeFile(file, '# Stack')
    await expect.poll(() => events.length, { timeout: 5000 }).toBe(1)
    expect(events[0]).toMatchObject({ kind: 'doc', doc: 'stack', name: null })
    await mkdir(path.join(root, 'design/requirements'))
    await writeFile(path.join(root, 'design/requirements/home.md'), '# Home')
    await expect.poll(() => events.length, { timeout: 5000 }).toBe(2)
    expect(events[1]).toMatchObject({
      kind: 'doc',
      doc: 'requirements',
      name: 'home',
    })
    await rm(file)
    await expect.poll(() => events.length, { timeout: 5000 }).toBe(3)
    expect(events[2]).toMatchObject({ doc: 'stack', hash: null })
  })
})

describe('review', () => {
  const change = (id: string, more = {}) => ({
    id,
    title: 'A new dialog',
    page: 'home',
    version: 'a',
    ...more,
  })
  const write = (items: unknown[]) =>
    writeFile(
      path.join(root, 'design/review.json'),
      JSON.stringify({ items }, null, 2),
    )

  it('has nothing to review without a file', async () => {
    expect(await project.review.read()).toEqual({ items: [], error: null })
    await expect(project.review.check()).rejects.toMatchObject({
      code: 'Invalid',
    })
  })

  it('checks that each change has a page and a version to show', async () => {
    await project.pages.createProposal(home)
    await write([change('one')])
    expect(await project.review.check()).toEqual({ items: 1 })
    await write([
      change('one', { version: 'b' }),
      change('two', { page: 'gone' }),
    ])
    await expect(project.review.check()).rejects.toThrow(
      /one: home has no version b; two: no screen "gone"/,
    )
  })

  it('saves the parts of an answer one after the other, and tells the watchers', async () => {
    await write([change('one'), change('two')])
    const events: DesignEvent[] = []
    project.watch((e) => events.push(e))
    await project.watching()
    await Promise.all([
      project.review.answer('one', { comment: 'Shorter' }),
      project.review.answer('one', { verdict: 'keep' }),
    ])
    expect((await project.review.read()).items).toMatchObject([
      { id: 'one', answer: { verdict: 'keep', comment: 'Shorter' } },
      { id: 'two' },
    ])
    await project.review.answer('one', { verdict: null })
    expect((await project.review.read()).items[0].answer).toEqual({
      verdict: null,
      comment: 'Shorter',
    })
    await expect.poll(() => events.length, { timeout: 5000 }).toBeGreaterThan(0)
    expect(events[0]).toMatchObject({ kind: 'doc', doc: 'review', name: null })
  })

  it('refuses an answer to an unknown change or a broken file', async () => {
    await write([change('one')])
    await expect(
      project.review.answer('two', { verdict: 'keep' }),
    ).rejects.toMatchObject({ code: 'NotFound' })
    await writeFile(path.join(root, 'design/review.json'), '{')
    await expect(
      project.review.answer('one', { verdict: 'keep' }),
    ).rejects.toMatchObject({ code: 'Invalid' })
    expect(await text('design/review.json')).toBe('{')
  })
})

describe('watch', () => {
  it('emits after an external write, once per change', async () => {
    const created = await project.pages.createProposal(button)
    const events: DesignEvent[] = []
    const stop = project.watch((e) => events.push(e))
    await project.watching()

    const html = '<html><body>changed outside</body></html>'
    await writeFile(path.join(root, 'design/proposals/button.html'), html)
    await expect.poll(() => events.length, { timeout: 5000 }).toBe(1)
    expect(events[0]).toMatchObject({
      kind: 'page',
      name: 'button',
      pageKind: 'component',
      variant: 'proposal',
    })
    expect(events[0]).toHaveProperty('hash')
    expect((events[0] as { hash: string }).hash).not.toBe(created.hash)

    await writeFile(
      path.join(root, 'theme/theme.inputs.css'),
      (await text('theme/theme.inputs.css')) + '\n',
    )
    await expect
      .poll(() => events.some((e) => e.kind === 'palette'), { timeout: 5000 })
      .toBe(true)

    stop()
    const count = events.length
    await writeFile(
      path.join(root, 'design/proposals/button.html'),
      '<html>again</html>',
    )
    await new Promise((r) => setTimeout(r, 400))
    expect(events.length).toBe(count)
  })
})
