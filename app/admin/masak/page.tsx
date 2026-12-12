import AdminGuard from "../AdminGuard";
import CookingList from "./CookingList";

export default function MasakPage() {
  return (
    <AdminGuard>
      <CookingList />
    </AdminGuard>
  );
}