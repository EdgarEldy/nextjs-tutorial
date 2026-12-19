import CategoryDetailPage from '@/features/categories/pages/CategoryDetailPage'

/** Props for the category detail route. `params` is a Promise in this
 * Next.js version and must be awaited before use. */
interface CategoryDetailRouteProps {
  params: Promise<{ id: string }>
}

/**
 * Render the category detail route through a thin App Router server wrapper.
 * Awaits the dynamic `id` segment and passes it down as a plain prop so the
 * feature component stays framework-agnostic.
 * @param props Route params promise
 * @returns Category detail feature page
 */
export default async function CategoryDetailRoute(
  { params }: CategoryDetailRouteProps,
): Promise<React.JSX.Element> {
  const { id } = await params
  return <CategoryDetailPage id={id} />
}
