"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import CustomerGuard, { useProfile } from "../CustomerGuard";

type Row = {
  id: string;
  order_no: string;
  total: number;
  is_paid: boolean;
  is_collected: boolean;
  fulfillment: "pickup" | "delivery";
  payment_method: "duitnow" | "cash";
  created_at: string;
  order_sessions: { title: string } | null;
  order_items: {
    qty: number;
    session_items: { menu_items: { name: string } | null } | null;
  }[];
};

function fmt(iso: string) {
  return new Date(iso).toLocaleString("ms-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

function Status({ o }: { o: Row }) {
  const [label, cls] =
    o.is_paid && o.is_collected
      ? ["Selesai", "bg-green-100 text-green-700"]
      : o.is_paid
      ? ["Dah bayar", "bg-sky-100 text-sky-700"]
      : ["Belum bayar", "bg-amber-100 text-amber-700"];
  return <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${cls}`}>{label}</span>;
}

function History() {
  const profile = useProfile();
  const [orders, setOrders] = useState<Row[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!profile) return;
    supabase
      .from("orders")
      .select(
        "id, order_no, total, is_paid, is_collected, fulfillment, payment_method, created_at, order_sessions(title), order_items(qty, session_items(menu_items(name)))"
      )
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(30)
      .then(({ data, error }) => {
        if (error) setError("Gagal memuatkan: " + error.message);
        setOrders((data ?? []) as unknown as Row[]);
      });
  }, [profile]);

  return (
    <div className="space-y-4 pb-10">
      <h1 className="font-display text-2xl font-bold">Order saya</h1>

      {error && <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-600">{error}</p>}

      {orders === null && (
        <div className="grid place-items-center py-10">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand/20 border-t-brand" />
        </div>
      )}

      {orders?.length === 0 && (
        <div className="rounded-[2rem] bg-white p-8 text-center shadow-sm">
          <p className="text-5xl">🧾</p>
          <p className="mt-3 font-display text-xl font-bold">Belum ada order</p>
          <p className="mt-1 text-sm text-ink/60">Order pertama anda akan muncul di sini.</p>
          <Link
            href="/"
            className="mt-5 inline-block rounded-full bg-brand px-6 py-3.5 font-semibold text-white"
          >
            Lihat menu
          </Link>
        </div>
      )}

      <ul className="space-y-3">
        {orders?.map((o) => (
          <li key={o.id} className="rounded-3xl bg-white p-4 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="font-display text-lg font-bold text-brand">{o.order_no}</p>
                <p className="truncate text-xs text-ink/50">
                  {o.order_sessions?.title ?? "Sesi"} · {fmt(o.created_at)}
                </p>
              </div>
              <Status o={o} />
            </div>

            <div className="my-3 border-t border-ink/5" />

            <div className="flex items-end justify-between gap-3">
              <ul className="min-w-0 text-sm">
                {o.order_items.map((it, i) => (
                  <li key={i}>
                    <span className="font-bold text-brand-dark">{it.qty}×</span>{" "}
                    {it.session_items?.menu_items?.name ?? "Menu"}
                  </li>
                ))}
              </ul>
              <p className="shrink-0 text-lg font-bold">RM {Number(o.total).toFixed(2)}</p>
            </div>

            <p className="mt-2 text-xs text-ink/50">
              {o.fulfillment === "delivery" ? "🛵 Hantar" : "🛍️ Ambil sendiri"} ·{" "}
              {o.payment_method === "duitnow" ? "📱 DuitNow" : "💵 Tunai"}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function OrderSayaPage() {
  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 pt-5">
      <CustomerGuard>
        <History />
      </CustomerGuard>
    </main>
  );
}
