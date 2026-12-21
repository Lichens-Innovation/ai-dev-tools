import { createFileRoute } from '@tanstack/react-router'
import { EmptyDoc, Markdown } from '#/components/docs/markdown'
import { getStack } from '#/server/functions'
import { useNavSections } from '#/studio/use-nav-sections'

export const Route = createFileRoute('/stack')({
  loader: () => getStack(),
  component: StackPage,
})

function StackPage() {
  const markdown = Route.useLoaderData()
  useNavSections(() => ({ document, window }), [])

  if (markdown === null)
    return (
      <EmptyDoc title="Stack" command="/select-stack">
        No stack yet. It is chosen once the pages are designed and the
        requirements are written, and saved in design/stack.md.
      </EmptyDoc>
    )
  return (
    <article className="mx-auto max-w-3xl p-6 pb-16">
      <Markdown source={markdown} from="stack" />
    </article>
  )
}
