import OrdersPage from '@/features/orders/pages/OrdersPage'

/**
 * Render the orders route through a thin App Router server wrapper.
 * @returns Orders feature page
 */
export default function OrdersRoute(): React.JSX.Element {
  return <OrdersPage />
}
