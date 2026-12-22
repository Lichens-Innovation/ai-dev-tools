import { Link } from '@tanstack/react-router'
import { isValidElement } from 'react'
import type { ReactNode } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { resolveDocLink } from '#/docs/doc-link'

type Source = 'requirements' | 'stack'

/** The visible text of rendered markdown: a heading's label in the section menu. */
function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(textOf).join('')
  if (isValidElement<{ children?: ReactNode }>(node))
    return textOf(node.props.children)
  return ''
}

function DocAnchor({
  href,
  from,
  children,
}: {
  href: string
  from: Source
  children: ReactNode
}) {
  const link = resolveDocLink(href, from)
  // A file the studio does not show: its path, as a tooltip.
  if (!link) return <span title={href}>{children}</span>
  if (link.to === 'external')
    return (
      <a href={link.href} target="_blank" rel="noreferrer">
        {children}
      </a>
    )
  if (link.to === 'stack') return <Link to="/stack">{children}</Link>
  if (link.to === 'requirements')
    return (
      <Link to="/requirements" search={{ page: link.page }}>
        {children}
      </Link>
    )
  return (
    <Link
      to="/pages/$kind/$name"
      params={{ kind: link.kind, name: link.name }}
      search={{ variant: 'proposal', version: link.version }}
    >
      {children}
    </Link>
  )
}

/** A requirements or stack file. Its `##` headings become the page's section menu. Raw HTML is not rendered. */
export function Markdown({ source, from }: { source: string; from: Source }) {
  return (
    <div className="prose max-w-none">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h2: ({ children }) => (
            <h2 data-nav-section={textOf(children)}>{children}</h2>
          ),
          a: ({ href, children }) => (
            <DocAnchor href={href ?? ''} from={from}>
              {children}
            </DocAnchor>
          ),
          // A wide table scrolls on its own, reachable from the keyboard.
          table: ({ children }) => (
            <div
              role="region"
              aria-label="Table"
              tabIndex={0}
              className="overflow-x-auto"
            >
              <table>{children}</table>
            </div>
          ),
        }}
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}

/** What a document page shows before its file exists: the skill that writes it. */
export function EmptyDoc({
  title,
  command,
  children,
}: {
  title: string
  command: string
  children: ReactNode
}) {
  return (
    <div className="mx-auto max-w-3xl p-6">
      <h1 className="m-0 text-[28px] tracking-tight">{title}</h1>
      <p className="mt-2 max-w-[70ch] text-(--ink-2)">{children}</p>
      <p className="mt-2 text-(--ink-2)">
        Run <code className="font-mono text-sm">{command}</code> in Claude Code.
        This page updates when the file is written.
      </p>
    </div>
  )
}
