import AdminGuard from "../AdminGuard";
import OrderList from "./OrderList";

export default function OrdersPage() {
  return (
    <AdminGuard>
      <OrderList />
    </AdminGuard>
  );
}