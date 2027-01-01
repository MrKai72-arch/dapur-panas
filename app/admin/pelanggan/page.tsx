import AdminGuard from "../AdminGuard";
import CustomerList from "./CustomerList";

export default function PelangganPage() {
  return (
    <AdminGuard>
      <CustomerList />
    </AdminGuard>
  );
}
