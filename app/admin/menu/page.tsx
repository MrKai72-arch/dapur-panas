import AdminGuard from "../AdminGuard";
import MenuManager from "./MenuManager";

export default function MenuPage() {
  return (
    <AdminGuard>
      <MenuManager />
    </AdminGuard>
  );
}