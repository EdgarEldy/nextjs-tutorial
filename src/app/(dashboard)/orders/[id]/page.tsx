import OrderDetailPage from '@/features/orders/pages/OrderDetailPage'

/** Props for the order detail route. `params` is a Promise in this
 * Next.js version and must be awaited before use. */
interface OrderDetailRouteProps {
  params: Promise<{ id: string }>
}

/**
 * Render the order detail route through a thin App Router server wrapper.
 * Awaits the dynamic `id` segment and passes it down as a plain prop so the
 * feature component stays framework-agnostic.
 * @param props Route params promise
 * @returns Order detail feature page
 */
export default async function OrderDetailRoute(
  { params }: OrderDetailRouteProps,
): Promise<React.JSX.Element> {
  const { id } = await params
  return <OrderDetailPage id={id} />
}
