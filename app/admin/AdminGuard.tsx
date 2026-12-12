"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const icon = {
  home: <path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />,
  orders: (
    <>
      <path d="M6 2h12v20l-3-2-3 2-3-2-3 2z" />
      <path d="M9 7h6M9 11h6M9 15h4" />
    </>
  ),
  cook: <path d="M12 2s5 4.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-4 1.5-4S9 10 10.5 10C10.5 6 12 2 12 2z" />,
  session: (
    <>
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4M8 2v4M3 10h18" />
    </>
  ),
  menu: <path d="M4 2v7a3 3 0 0 0 6 0V2M7 2v20M17 2c-2 0-3 2.2-3 5.5S15 12 17 12v10" />,
};

const nav = [
  { href: "/admin", label: "Utama", icon: icon.home },
  { href: "/admin/orders", label: "Order", icon: icon.orders },
  { href: "/admin/masak", label: "Masak", icon: icon.cook },
  { href: "/admin/sesi", label: "Sesi", icon: icon.session },
  { href: "/admin/menu", label: "Menu", icon: icon.menu },
];

function greeting() {
  const h = Number(
    new Date().toLocaleString("en-US", {
      timeZone: "Asia/Kuala_Lumpur",
      hour: "numeric",
      hour12: false,
    })
  );
  if (h < 12) return "Selamat pagi";
  if (h < 15) return "Selamat tengah hari";
  if (h < 19) return "Selamat petang";
  return "Selamat malam";
}

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");

  useEffect(() => {
    async function check() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/admin/login");
        return;
      }

      // Hanya akaun dalam table "admins" dibenarkan
      const { data } = await supabase
        .from("admins")
        .select("user_id")
        .eq("user_id", session.user.id)
        .maybeSingle();

      setState(data ? "ok" : "denied");
    }
    check();
  }, [router]);

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/admin/login");
  }

  if (state === "loading") {
    return (
      <main className="grid min-h-dvh place-items-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand/20 border-t-brand" />
      </main>
    );
  }

  if (state === "denied") {
    return (
      <main className="mx-auto max-w-md p-4 pt-16">
        <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
          <p className="text-5xl">🔒</p>
          <h2 className="mt-3 font-display text-2xl font-bold">Tiada akses</h2>
          <p className="mt-2 text-sm text-ink/60">Akaun ini tiada akses admin.</p>
          <button
            onClick={logout}
            className="mt-6 rounded-full border border-ink/10 px-6 py-3 font-semibold"
          >
            Log keluar
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 pt-5 pb-32">
      <header className="mb-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="grid h-11 w-11 place-items-center rounded-full bg-brand text-xl shadow-md shadow-brand/30">
            🍳
          </div>
          <div>
            <p className="text-xs text-ink/50">{greeting()} 👋</p>
            <p className="font-display text-lg font-bold leading-tight">Admin Dapur Panas</p>
          </div>
        </div>
        <button
          onClick={logout}
          className="grid h-11 w-11 place-items-center rounded-full bg-white text-ink/60 shadow-sm active:scale-95"
          aria-label="Log keluar"
          title="Log keluar"
        >
          <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
          </svg>
        </button>
      </header>

      {children}

      <nav className="fixed inset-x-0 bottom-0 z-30 px-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <ul className="mx-auto flex max-w-md items-center justify-between rounded-full bg-ink p-2 shadow-xl shadow-ink/25">
          {nav.map((n) => {
            const active = pathname === n.href;
            return (
              <li key={n.href} className="flex-1">
                <Link
                  href={n.href}
                  className={`flex flex-col items-center gap-0.5 rounded-full py-2 text-[10px] font-semibold transition ${
                    active ? "bg-brand text-white" : "text-white/55"
                  }`}
                >
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    {n.icon}
                  </svg>
                  {n.label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </main>
  );
}