import { existsSync } from 'node:fs'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import type { PlayData } from '#/player/play-data'
import { renderPath } from '#/studio/render-path'
import type { DesignProject } from './design-project'
import { conflict, invalid, notFound } from './errors'

/** Where an export goes, in the project. The next one replaces it. */
export const EXPORT_DIR = 'design-export'
/** What an export writes there. Anything else in the folder is left alone. */
const PARTS = ['index.html', 'player', 'design']
const DATA =
  /(<script type="application\/json" id="play-data">)[\s\S]*?(<\/script>)/
/* The studio sends this as a header with every page (render.ts); a static host does not. */
const POLICY = `<meta http-equiv="Content-Security-Policy" content="script-src 'none'; object-src 'none'; form-action 'none'">`

export interface PlayExport {
  dir: string
  pages: string[]
  scenarios: string[]
  /** What was left out because it cannot be read, and why. */
  skipped: string[]
}

/** A page as it is published: without the notes its comments hold, and unable to run a script. */
export function publishedPage(html: string): string {
  const clean = html.replace(/<!--[\s\S]*?-->/g, '')
  const head = /<head(?:\s[^>]*)?>/i
  return head.test(clean)
    ? clean.replace(head, (tag) => tag + POLICY)
    : clean.replace(/^\s*(?:<!doctype[^>]*>)?/i, (start) => start + POLICY)
}

const escapeHtml = (text: string) =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;')

/** The assets the pages load, directly or through a stylesheet: design/assets also holds those of pages left out. */
async function assetsOf(dir: string, pages: string[]): Promise<string[]> {
  if (!existsSync(dir)) return []
  const left = new Set(
    (await readdir(dir, { withFileTypes: true, recursive: true }))
      // Files only: a link could lead out of the project.
      .filter((entry) => entry.isFile())
      .map((entry) =>
        path.relative(dir, path.join(entry.parentPath, entry.name)),
      ),
  )
  const used: string[] = []
  const sources = [...pages]
  for (let text = sources.pop(); text !== undefined; text = sources.pop())
    for (const file of left) {
      if (!text.includes(path.basename(file))) continue
      left.delete(file)
      used.push(file)
      if (/\.(?:css|svg)$/i.test(file))
        sources.push(await readFile(path.join(dir, file), 'utf8'))
    }
  return used
}

/**
 * Writes the design as a static site: the player (`dist/player`), the designed screens (the proposal, else the
 * reference), their assets and the scenarios. No wireframes, requirements, stack or palette, and no path of this
 * machine.
 */
export async function exportPlay(
  project: DesignProject,
  playerDir = path.resolve('dist/player'),
): Promise<PlayExport> {
  const out = path.join(project.root, EXPORT_DIR)
  const index = await readFile(
    path.join(playerDir, 'index.html'),
    'utf8',
  ).catch(() => null)
  if (index === null)
    throw notFound('The player is not built: run `pnpm build` in the studio')

  const old = await readFile(path.join(out, 'index.html'), 'utf8').catch(
    () => '',
  )
  if (!DATA.test(old) && PARTS.some((part) => existsSync(path.join(out, part))))
    throw conflict(
      `${EXPORT_DIR}/ holds files that are not an export: move them first`,
    )

  const screens = (await project.pages.list())
    .filter((p) => p.kind === 'screen' && (p.hasProposal || p.hasReference))
    .map((p): PlayData['screens'][number] => ({
      name: p.name,
      variant: p.hasProposal ? 'proposal' : 'reference',
    }))
  if (!screens.length) throw invalid('No designed screen to export')
  const pages = await Promise.all(
    screens.map(async ({ name, variant }) => {
      const ref = { kind: 'screen', name } as const
      const { html } = await project.pages.read(ref, variant)
      return {
        file: renderPath(ref, variant, 'a', 'design'),
        html: publishedPage(html),
      }
    }),
  )

  const files = await project.docs.scenarios()
  const calmStart = await project.docs.calmStart()
  const skipped = files.flatMap((f) =>
    f.error === null ? [] : [`${f.name}.json: ${f.error}`],
  )
  if (calmStart.error !== null) skipped.push(`_start.json: ${calmStart.error}`)
  const data: PlayData = {
    name: (await project.name()) ?? 'Design',
    screens,
    routes: await project.docs.routes(),
    // The requirement ids mean nothing without the requirements.
    scenarios: files.flatMap((f) =>
      f.scenario ? [{ ...f, scenario: { ...f.scenario, covers: [] } }] : [],
    ),
    calmStart: calmStart.start ?? {},
  }
  const json = JSON.stringify(data).replace(/</g, '\\u003c')

  const assetsDir = path.join(project.root, 'design/assets')
  // The scenarios bring markup too, and so may bring images.
  const assets = await assetsOf(assetsDir, [...pages.map((p) => p.html), json])

  for (const part of PARTS)
    await rm(path.join(out, part), { recursive: true, force: true })
  await mkdir(out, { recursive: true })
  await cp(path.join(playerDir, 'player'), path.join(out, 'player'), {
    recursive: true,
  })
  for (const { file, html } of pages) await write(path.join(out, file), html)
  for (const file of assets)
    await write(
      path.join(out, 'design/assets', file),
      await readFile(path.join(assetsDir, file)),
    )
  await write(
    path.join(out, 'index.html'),
    index
      .replace(/<!--[\s\S]*?-->\s*/g, '')
      .replace(
        /<title>.*?<\/title>/,
        () => `<title>${escapeHtml(data.name)}</title>`,
      )
      .replace(
        DATA,
        (_, start: string, end: string) => `${start}${json}${end}`,
      ),
  )

  return {
    dir: EXPORT_DIR,
    pages: screens.map((s) => s.name),
    scenarios: data.scenarios.map((s) => s.name),
    skipped,
  }
}

async function write(file: string, content: string | Buffer) {
  await mkdir(path.dirname(file), { recursive: true })
  await writeFile(file, content)
}
