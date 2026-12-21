import { Link, createFileRoute } from '@tanstack/react-router'
import { EmptyDoc, Markdown } from '#/components/docs/markdown'
import { getRequirements } from '#/server/functions'
import { useNavSections } from '#/studio/use-nav-sections'

export const Route = createFileRoute('/requirements')({
  validateSearch: (search: Record<string, unknown>): { page?: string } =>
    typeof search.page === 'string' ? { page: search.page } : {},
  loader: () => getRequirements(),
  component: RequirementsPage,
})

function RequirementsPage() {
  const docs = Route.useLoaderData()
  const { page } = Route.useSearch()
  const open = docs.find((d) => d.name === page) ?? docs.at(0)
  useNavSections(() => ({ document, window }), [])

  if (!open)
    return (
      <EmptyDoc title="Requirements" command="/to-requirements">
        No requirements yet. They are written from the designed pages, and saved
        in design/requirements: one file for the whole app and one per page.
      </EmptyDoc>
    )
  return (
    <div className="mx-auto max-w-3xl p-6 pb-16">
      <nav
        aria-label="Requirements files"
        className="mb-6 flex flex-wrap gap-1 border-b border-(--line) pb-3"
      >
        {docs.map((doc) => (
          <Link
            key={doc.name}
            to="/requirements"
            search={{ page: doc.name }}
            aria-current={doc === open ? 'page' : undefined}
            className="rounded-md px-2.5 py-1 text-[13px] text-(--ink) no-underline hover:bg-(--bg-2) aria-[current=page]:bg-(--bg-2) aria-[current=page]:font-semibold"
          >
            {doc.name === 'global' ? 'Whole app' : doc.name}
          </Link>
        ))}
      </nav>
      <article>
        <Markdown source={open.markdown} from="requirements" />
      </article>
    </div>
  )
}
