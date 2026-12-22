import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js'
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js'
import { z } from 'zod'
import { DesignError } from './errors'
import { exportPlay } from './export-play'
import type { Studio } from './studio'
import { compactWireframe, parseScene } from './wireframe'

const version = z
  .string()
  .regex(/^[a-z]$/)
  .describe('Proposal version: a (the proposal) or an alternate letter b..z')
const pageKind = z.enum(['component', 'screen'])
const pageShape = {
  kind: pageKind.describe('component or screen'),
  name: z
    .string()
    .describe('kebab-case page name, e.g. "button". Never a path.'),
}

type ToolResult = {
  content: (
    | { type: 'text'; text: string }
    | { type: 'image'; data: string; mimeType: string }
  )[]
  isError?: boolean
}
const ok = (value: unknown): ToolResult => ({
  content: [
    {
      type: 'text',
      text: typeof value === 'string' ? value : JSON.stringify(value, null, 2),
    },
  ],
})

async function run(fn: () => Promise<unknown> | unknown): Promise<ToolResult> {
  try {
    return ok(await fn())
  } catch (error) {
    if (error instanceof DesignError)
      return {
        content: [{ type: 'text', text: `${error.code}: ${error.message}` }],
        isError: true,
      }
    throw error
  }
}

/** The design tools: thin over DesignProject, the same module the UI server functions use. */
export function createMcpServer({
  project,
  selection,
  hub,
}: Studio): McpServer {
  const server = new McpServer({ name: 'design-studio', version: '0.1.0' })

  server.registerTool(
    'list_pages',
    {
      description:
        'List pages (components, screens) with their reference/proposal state, hashes, versions and wireframes.',
    },
    () => run(() => project.pages.list()),
  )

  server.registerTool(
    'get_page',
    {
      description:
        'Read a page: { html, hash }. Version a is the proposal, b..z alternates.',
      inputSchema: {
        ...pageShape,
        variant: z.enum(['reference', 'proposal']).default('proposal'),
        version: version.optional(),
      },
    },
    ({ kind, name, variant, version: v }) =>
      run(() => project.pages.read({ kind, name }, variant, v)),
  )

  server.registerTool(
    'create_alternate',
    {
      description:
        'Write a new alternate version (next free letter; a if no proposal yet) of a page. Start from get_page; load only design/assets files. Returns { version, hash }.',
      inputSchema: {
        ...pageShape,
        html: z.string().describe('The complete HTML document'),
      },
    },
    ({ kind, name, html }) =>
      run(() => project.pages.createAlternate({ kind, name }, html)),
  )

  server.registerTool(
    'list_wireframes',
    {
      description: "List a page's wireframes (Excalidraw drawings) by name.",
      inputSchema: pageShape,
    },
    ({ kind, name }) => run(() => project.wireframes.list({ kind, name })),
  )

  server.registerTool(
    'get_wireframe',
    {
      description:
        'Read a wireframe compactly: base version, shapes (source selector and changes for generated ones; none for user-drawn) and removed selectors. Positions in page pixels.',
      inputSchema: {
        ...pageShape,
        wireframe: z.string().describe('The wireframe name, kebab-case'),
      },
    },
    ({ kind, name, wireframe }) =>
      run(async () =>
        compactWireframe(
          parseScene(
            (await project.wireframes.read({ kind, name }, wireframe)).json,
          ),
        ),
      ),
  )

  server.registerTool(
    'create_proposal',
    {
      description: 'Create a page proposal as a copy of its reference.',
      inputSchema: pageShape,
    },
    ({ kind, name }) => run(() => project.pages.createProposal({ kind, name })),
  )

  server.registerTool(
    'write_page',
    {
      description:
        'Overwrite an existing proposal version (default a) with baseHash from get_page or the last write. Load only design/assets files.',
      inputSchema: {
        ...pageShape,
        html: z.string().describe('The complete HTML document'),
        baseHash: z.string(),
        variant: z
          .enum(['proposal', 'reference'])
          .default('proposal')
          .describe('Only "proposal" is writable'),
        version: version.optional(),
      },
    },
    ({ kind, name, html, baseHash, variant, version: v }) =>
      run(() => {
        if (variant !== 'proposal')
          throw new DesignError(
            'Invalid',
            'References are read only: write the proposal',
          )
        return project.pages.saveProposal({ kind, name }, html, baseHash, v)
      }),
  )

  server.registerTool(
    'get_selection',
    {
      description:
        'The page, view and picked element (with token trace) open in the browser.',
    },
    () => run(() => selection.get()),
  )

  server.registerTool(
    'get_palette',
    {
      description:
        'Read the palette: inputs, tokens, overrides, contrast audit, hash.',
    },
    () => run(() => project.palette.read()),
  )

  server.registerTool(
    'set_palette',
    {
      description:
        'Save the palette and regenerate outputs. inputs: { name: { lm, dm } } hex; tokens: hand-authored values; overrides: semantic -> token name.',
      inputSchema: {
        inputs: z.record(
          z.string(),
          z.object({ lm: z.string(), dm: z.string() }),
        ),
        tokens: z.record(z.string(), z.string()).default({}),
        overrides: z.record(z.string(), z.string()).default({}),
        baseHash: z.string(),
      },
    },
    ({ inputs, tokens, overrides, baseHash }) =>
      run(() => project.palette.save({ inputs, tokens, overrides }, baseHash)),
  )

  server.registerTool(
    'list_sketch_requests',
    {
      description:
        'List Make real requests, newest first. Pending and sent ones await you.',
      inputSchema: {
        status: z.enum(['pending', 'sent', 'done', 'failed']).optional(),
      },
    },
    ({ status }) =>
      run(async () =>
        (await project.requests.list({ status })).map((r) => ({
          id: r.id,
          page: r.page,
          wireframe: r.wireframe ?? null,
          status: r.status,
          shapes: r.shapeIds.length,
          ...(r.version ? { version: r.version } : {}),
          createdAt: r.createdAt,
        })),
      ),
  )

  server.registerTool(
    'get_sketch_request',
    {
      description:
        "Read a Make real request: its wireframe (as get_wireframe) and a PNG. Text is the user's notes; turn positions into layout, not coordinates.",
      inputSchema: { id: z.string() },
    },
    async ({ id }): Promise<ToolResult> => {
      const result = await run(() => project.requests.get(id))
      if (result.isError) return result
      const png = await project.requests.png(id).catch(() => null)
      if (png)
        result.content.push({
          type: 'image',
          data: png.toString('base64'),
          mimeType: 'image/png',
        })
      return result
    },
  )

  server.registerTool(
    'resolve_sketch_request',
    {
      description:
        'Close a Make real request: done with a summary and the version written, or failed with the reason.',
      inputSchema: {
        id: z.string(),
        status: z.enum(['done', 'failed']),
        summary: z
          .string()
          .describe('Done: what you wrote. Failed: why it could not be done.'),
        version: version
          .optional()
          .describe(
            'Done: the proposal version written (b, c…; a if it was the first proposal)',
          ),
      },
    },
    ({ id, status, summary, version: v }) =>
      run(() =>
        project.requests.resolve(id, { status, note: summary, version: v }),
      ),
  )

  server.registerTool(
    'export_design',
    {
      description:
        'Write the designed screens and their scenarios to design-export/ in the project: a static site that only plays them, ready to host. Replaces the previous export. Returns { dir, pages, scenarios, skipped }.',
    },
    () => run(() => exportPlay(project)),
  )

  server.registerTool(
    'open_page',
    {
      description:
        'Show a page reference, proposal version or wireframe in the browser.',
      inputSchema: {
        ...pageShape,
        variant: z
          .enum(['reference', 'proposal', 'wireframe'])
          .default('proposal'),
        version: version.optional().describe('For a proposal; default a'),
        wireframe: z.string().optional().describe('For a wireframe: its name'),
      },
    },
    ({ kind, name, variant, version: v, wireframe }) =>
      run(async () => {
        const ref = { kind, name }
        if (variant === 'wireframe') {
          if (!wireframe)
            throw new DesignError('Invalid', 'Name the wireframe to open')
          await project.wireframes.read(ref, wireframe)
          hub.publish({
            type: 'open',
            kind,
            name,
            target: { view: 'wireframe', wireframe },
          })
        } else if (variant === 'reference') {
          await project.pages.read(ref, 'reference')
          hub.publish({
            type: 'open',
            kind,
            name,
            target: { view: 'reference' },
          })
        } else {
          await project.pages.read(ref, 'proposal', v)
          hub.publish({
            type: 'open',
            kind,
            name,
            target: { view: 'proposal', version: v ?? 'a' },
          })
        }
        return 'ok'
      }),
  )

  server.registerTool(
    'open_review',
    {
      description:
        'Check design/review.json, then show its design changes in the browser, in Play, for the user to keep or not. The same list is at /review in the studio, for a user whose browser is not open on it.',
    },
    () =>
      run(async () => {
        const checked = await project.review.check()
        hub.publish({ type: 'review' })
        return checked
      }),
  )

  return server
}

/** One stateless Streamable HTTP exchange: a fresh server and transport per request. */
export async function handleMcp(
  request: Request,
  studio: Studio,
): Promise<Response> {
  const server = createMcpServer(studio)
  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined,
    enableJsonResponse: true,
  })
  await server.connect(transport)
  return transport.handleRequest(request)
}
