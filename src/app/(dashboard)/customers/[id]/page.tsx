import CustomerDetailPage from '@/features/customers/pages/CustomerDetailPage'

/** Props for the customer detail route. `params` is a Promise in this
 * Next.js version and must be awaited before use. */
interface CustomerDetailRouteProps {
  params: Promise<{ id: string }>
}

/**
 * Render the customer detail route through a thin App Router server
 * wrapper. Awaits the dynamic `id` segment and passes it down as a plain
 * prop so the feature component stays framework-agnostic.
 * @param props Route params promise
 * @returns Customer detail feature page
 */
export default async function CustomerDetailRoute(
  { params }: CustomerDetailRouteProps,
): Promise<React.JSX.Element> {
  const { id } = await params
  return <CustomerDetailPage id={id} />
}
