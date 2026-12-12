import AdminGuard from "../AdminGuard";
import SessionManager from "./SessionManager";

export default function SesiPage() {
  return (
    <AdminGuard>
      <SessionManager />
    </AdminGuard>
  );
}