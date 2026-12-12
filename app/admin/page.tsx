import AdminGuard from "./AdminGuard";
import Dashboard from "./Dashboard";

export default function AdminHome() {
  return (
    <AdminGuard>
      <Dashboard />
    </AdminGuard>
  );
}