import Link from "next/link";
import AdminGuard from "./AdminGuard";

const tasks = [
  { label: "Urus sesi order", href: "/admin/sesi" },
  { label: "Senarai masak", href: "/admin/masak" },
  { label: "Senarai order", href: "/admin/orders" },
  { label: "Urus menu", href: "/admin/menu" },
];

export default function AdminHome() {
  return (
    <AdminGuard>
      <p className="mb-4 text-gray-400">Selamat datang! Pilih tugasan:</p>
      <ul className="space-y-3">
        {tasks.map((t) =>
          t.href ? (
            <li key={t.label}>
              <Link href={t.href} className="block rounded-xl border p-4 font-medium">
                {t.label} →
              </Link>
            </li>
          ) : (
            <li key={t.label} className="rounded-xl border p-4 text-gray-400">
              {t.label} <span className="text-sm">(akan datang)</span>
            </li>
          )
        )}
      </ul>
    </AdminGuard>
  );
}