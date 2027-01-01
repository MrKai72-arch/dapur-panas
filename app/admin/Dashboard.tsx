"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { useSessions } from "./SessionSelect";
import { Pill } from "./ui";

type Stat = { is_paid: boolean; is_collected: boolean; total: number };

function fmt(iso: string) {
  return new Date(iso).toLocaleString("ms-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function Tile({
  href,
  value,
  label,
  dot,
}: {
  href: string;
  value: string | number;
  label: string;
  dot: string;
}) {
  return (
    <Link href={href} className="rounded-3xl bg-white p-4 shadow-sm transition active:scale-[0.98]">
      <div className="flex items-start justify-between">
        <p className="text-3xl font-bold">{value}</p>
        <span className="text-ink/30">→</span>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-sm text-ink/60">
        <span className={`h-2 w-2 rounded-full ${dot}`} />
        {label}
      </p>
    </Link>
  );
}

export default function Dashboard() {
  const { sessions, selected, loaded } = useSessions();
  const [orders, setOrders] = useState<Stat[]>([]);
  const session = sessions.find((s) => s.id === selected);

  useEffect(() => {
    if (!selected) return;
    supabase
      .from("orders")
      .select("is_paid,is_collected,total")
      .eq("session_id", selected)
      .then(({ data }) => setOrders((data ?? []) as Stat[]));
  }, [selected]);

  if (loaded && !session) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
        <p className="text-5xl">📅</p>
        <h2 className="mt-3 font-display text-2xl font-bold">Belum ada sesi</h2>
        <p className="mt-2 text-sm text-ink/60">Cipta sesi order pertama untuk mula terima order.</p>
        <Link
          href="/admin/sesi"
          className="mt-6 inline-block rounded-full bg-brand px-6 py-3.5 font-semibold text-white"
        >
          Cipta sesi
        </Link>
      </div>
    );
  }

  const sum = orders.reduce((a, o) => a + Number(o.total), 0);
  const unpaid = orders.filter((o) => !o.is_paid).length;
  const uncollected = orders.filter((o) => !o.is_collected).length;
  const paid = orders.length - unpaid;
  const isOpen = session?.status === "open" && new Date(session.closes_at) > new Date();

  return (
    <div className="space-y-4">
      <section className="rounded-[2rem] bg-white p-5 shadow-sm">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-ink/50">Sesi semasa</p>
            <p className="truncate font-display text-xl font-bold">{session?.title ?? "..."}</p>
          </div>
          {session &&
            (isOpen ? (
              <Pill tone="green">● Dibuka</Pill>
            ) : session.status === "open" ? (
              <Pill tone="amber">Tamat masa</Pill>
            ) : (
              <Pill tone="gray">Ditutup</Pill>
            ))}
        </div>

        <div className="mt-5 flex items-end justify-between">
          <div>
            <p className="text-sm text-ink/50">Jumlah order</p>
            <p className="text-5xl font-bold leading-none">{orders.length}</p>
          </div>
          <div className="text-right">
            <p className="text-sm text-ink/50">Jualan</p>
            <p className="text-2xl font-bold text-brand-dark">RM {sum.toFixed(2)}</p>
          </div>
        </div>

        {session && (
          <p className="mt-4 rounded-2xl bg-cream px-3 py-2 text-xs text-ink/60">
            ⏰ Order tutup {fmt(session.closes_at)}
          </p>
        )}
      </section>

      <div className="grid grid-cols-2 gap-3">
        <Tile href="/admin/orders" value={unpaid} label="Belum bayar" dot="bg-amber-500" />
        <Tile href="/admin/orders" value={uncollected} label="Belum ambil" dot="bg-sky-500" />
        <Tile href="/admin/orders" value={paid} label="Dah bayar" dot="bg-green-500" />
        <Tile href="/admin/masak" value="🍳" label="Senarai masak" dot="bg-brand" />
      </div>

      <section className="rounded-3xl bg-white p-2 shadow-sm">
        {[
          { href: "/admin/sesi", icon: "📅", label: "Urus sesi order" },
          { href: "/admin/menu", icon: "🍽️", label: "Urus menu" },
          { href: "/admin/pelanggan", icon: "⭐", label: "Pelanggan & point" },
        ].map((t) => (
          <Link
            key={t.href}
            href={t.href}
            className="flex items-center gap-3 rounded-2xl p-3 font-semibold transition active:bg-cream"
          >
            <span className="grid h-10 w-10 place-items-center rounded-full bg-brand-soft">{t.icon}</span>
            <span className="flex-1">{t.label}</span>
            <span className="text-ink/30">›</span>
          </Link>
        ))}
      </section>
    </div>
  );
}
