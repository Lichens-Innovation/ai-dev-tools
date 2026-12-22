import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { openProject } from '../src/server/design-project'
import type { DesignProject } from '../src/server/design-project'
import { exportPlay, publishedPage } from '../src/server/export-play'
import type { PlayData } from '../src/player/play-data'
import { tempProject } from './helpers'

let root: string
let player: string
let cleanup: () => Promise<void>
let project: DesignProject

const put = async (file: string, text: string) => {
  await mkdir(path.dirname(path.join(root, file)), { recursive: true })
  await writeFile(path.join(root, file), text)
}
const read = (file: string) =>
  readFile(path.join(root, 'design-export', file), 'utf8')
const has = (file: string) => existsSync(path.join(root, 'design-export', file))

beforeEach(async () => {
  ;({ root, cleanup } = await tempProject())
  project = openProject(root)
  player = await mkdtemp(path.join(os.tmpdir(), 'player-'))
  await mkdir(path.join(player, 'player'))
  await writeFile(path.join(player, 'player/main.js'), 'play()')
  await writeFile(
    path.join(player, 'index.html'),
    '<title>Design</title><script type="application/json" id="play-data">null</script>',
  )
})

afterEach(async () => {
  await project.close()
  await cleanup()
  await rm(player, { recursive: true, force: true })
})

async function data(): Promise<PlayData> {
  const json = /id="play-data">([\s\S]*?)<\/script>/.exec(
    await read('index.html'),
  )
  return JSON.parse(json?.[1] ?? '') as PlayData
}

it('writes the screens, their assets, the scenarios and the player', async () => {
  await put(
    'design/proposals/screens/costs.html',
    '<p>Costs</p><img src="../../assets/a1.png">',
  )
  await put('design/assets/a1.png', 'used')
  await put('design/assets/b2.png', 'unused')
  await put('design/requirements/global.md', 'Internal notes')
  await put(
    'design/scenarios/alarm.json',
    JSON.stringify({
      title: 'Alarm',
      covers: ['HOME-1'],
      steps: [
        {
          page: 'home',
          text: 'Go',
          changes: [{ select: 'h1', html: '</script><b>$& hi</b>' }],
        },
      ],
    }),
  )
  await put('design/scenarios/broken.json', '{')
  await put(
    'design/scenarios/_start.json',
    '{"home":[{"select":"h1","text":"Calm"}]}',
  )

  const result = await exportPlay(project, player)
  expect(result).toMatchObject({
    dir: 'design-export',
    pages: ['costs', 'home'],
    scenarios: ['alarm'],
  })
  expect(result.skipped).toEqual([expect.stringMatching(/^broken\.json: /)])

  const written = await data()
  expect(written.screens).toEqual([
    { name: 'costs', variant: 'proposal' },
    { name: 'home', variant: 'reference' },
  ])
  expect(written.scenarios[0].scenario?.covers).toEqual([])
  expect(written.scenarios[0].scenario?.steps[0].changes[0].html).toBe(
    '</script><b>$& hi</b>',
  )
  expect(written.calmStart).toEqual({ home: [{ select: 'h1', text: 'Calm' }] })
  expect(await read('index.html')).not.toContain(root)

  expect(await read('design/screens/home.html')).toContain('Get started')
  expect(await read('design/assets/a1.png')).toBe('used')
  expect(has('design/assets/project.css')).toBe(true)
  expect(has('design/assets/b2.png')).toBe(false)
  expect(has('design/requirements')).toBe(false)
  expect(await read('player/main.js')).toBe('play()')
})

it('replaces an earlier export, and only that', async () => {
  await put('design/proposals/screens/old.html', '<p>Old</p>')
  await exportPlay(project, player)
  await put('design-export/deploy.md', 'mine')
  await rm(path.join(root, 'design/proposals/screens/old.html'))
  await exportPlay(project, player)
  expect(has('design/proposals/screens/old.html')).toBe(false)
  expect(await read('deploy.md')).toBe('mine')
})

it('refuses to overwrite files that are not an export', async () => {
  await put('design-export/index.html', 'my site')
  await expect(exportPlay(project, player)).rejects.toThrow('not an export')
  expect(await read('index.html')).toBe('my site')
})

it('says when the player is not built', async () => {
  await expect(exportPlay(project, path.join(root, 'none'))).rejects.toThrow(
    'not built',
  )
})

it('publishes pages without their notes and without scripts', () => {
  const page = publishedPage(
    '<!doctype html><html><head lang="en"><title>x</title></head><body><!-- a\nnote --><header>H</header></body></html>',
  )
  expect(page).toMatch(/<head lang="en"><meta http-equiv="Content-Security/)
  expect(page).not.toContain('note')
  expect(page).toContain('<header>H</header>')
  expect(publishedPage('<!doctype html><p>x</p>')).toMatch(
    /^<!doctype html><meta .*<p>x<\/p>$/,
  )
})
