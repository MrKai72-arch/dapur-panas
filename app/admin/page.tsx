import AdminGuard from "./AdminGuard";

export default function AdminHome() {
  return (
    <AdminGuard>
      <p className="mb-4 text-gray-400">Selamat datang! Pilih tugasan:</p>
      <ul className="space-y-3">
        {["Urus sesi order", "Senarai masak", "Senarai order", "Urus menu"].map((t) => (
          <li key={t} className="rounded-xl border p-4 text-gray-400">
            {t} <span className="text-sm">(akan datang)</span>
          </li>
        ))}
      </ul>
    </AdminGuard>
  );
}