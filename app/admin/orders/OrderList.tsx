"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { SessionSelect, useSessions } from "../SessionSelect";
import { PageTitle, Pill, Msg, btnGhost } from "../ui";

type OrderRow = {
  id: string;
  order_no: string;
  customer_name: string;
  phone: string;
  address: string | null;
  fulfillment: "pickup" | "delivery";
  payment_method: "duitnow" | "cash";
  receipt_path: string | null;
  is_paid: boolean;
  is_collected: boolean;
  total: number;
  notes: string | null;
  created_at: string;
  order_items: {
    qty: number;
    unit_price: number;
    points_used: number;
    session_items: { menu_items: { name: string } | null } | null;
  }[];
};

type Filter = "semua" | "belum-bayar" | "belum-ambil" | "hantar";

function mapsLink(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

function waNumber(phone: string) {
  return phone.startsWith("0") ? "6" + phone : phone;
}

function ago(iso: string) {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (min < 1) return "baru tadi";
  if (min < 60) return `${min} min lalu`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} jam lalu`;
  return new Date(iso).toLocaleDateString("ms-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    day: "numeric",
    month: "short",
  });
}

function Status({ o }: { o: OrderRow }) {
  if (o.is_paid && o.is_collected) return <Pill tone="green">Selesai</Pill>;
  if (o.is_paid) return <Pill tone="blue">Dah bayar</Pill>;
  return <Pill tone="amber">Belum bayar</Pill>;
}

export default function OrderList() {
  const { sessions, selected, setSelected, loaded } = useSessions();
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [filter, setFilter] = useState<Filter>("semua");
  const [error, setError] = useState("");
  const [receiptUrl, setReceiptUrl] = useState("");

  const load = useCallback(async (id: string) => {
    if (!id) return;
    const { data, error } = await supabase
      .from("orders")
      .select("*, order_items(qty, unit_price, points_used, session_items(menu_items(name)))")
      .eq("session_id", id)
      .order("order_no");
    if (error) {
      setError("Gagal memuatkan: " + error.message);
      return;
    }
    setError("");
    setOrders((data ?? []) as unknown as OrderRow[]);
  }, []);

  useEffect(() => {
    load(selected);
  }, [selected, load]);

  async function toggle(o: OrderRow, field: "is_paid" | "is_collected") {
    const value = !o[field];
    setOrders((prev) => prev.map((x) => (x.id === o.id ? { ...x, [field]: value } : x)));
    const { error } = await supabase
      .from("orders")
      .update({ [field]: value })
      .eq("id", o.id);
    if (error) {
      setError("Gagal kemas kini: " + error.message);
      load(selected);
    }
  }

  async function showReceipt(path: string) {
    const { data, error } = await supabase.storage.from("receipts").createSignedUrl(path, 120);
    if (error || !data) {
      setError("Gagal buka resit: " + (error?.message ?? "tidak diketahui"));
      return;
    }
    setReceiptUrl(data.signedUrl);
  }

  const toDeliver = orders.filter((o) => o.fulfillment === "delivery" && !o.is_collected);
  const shown = orders.filter((o) =>
    filter === "belum-bayar"
      ? !o.is_paid
      : filter === "belum-ambil"
      ? !o.is_collected
      : filter === "hantar"
      ? o.fulfillment === "delivery" && !o.is_collected
      : true
  );
  const paidCount = orders.filter((o) => o.is_paid).length;
  const sum = orders.reduce((a, o) => a + Number(o.total), 0);

  return (
    <div className="space-y-5">
      <PageTitle title="Senarai order" />

      {loaded && sessions.length === 0 && (
        <p className="rounded-3xl bg-white p-6 text-center text-ink/50 shadow-sm">
          Belum ada sesi order.
        </p>
      )}

      {sessions.length > 0 && (
        <SessionSelect sessions={sessions} selected={selected} onChange={setSelected} />
      )}

      <Msg text={error} />

      {sessions.length > 0 && (
        <>
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-3xl bg-white p-3 shadow-sm">
              <p className="text-2xl font-bold">{orders.length}</p>
              <p className="text-xs text-ink/50">Order</p>
            </div>
            <div className="rounded-3xl bg-white p-3 shadow-sm">
              <p className="text-2xl font-bold">
                {paidCount}
                <span className="text-sm text-ink/30">/{orders.length}</span>
              </p>
              <p className="text-xs text-ink/50">Dah bayar</p>
            </div>
            <div className="rounded-3xl bg-white p-3 shadow-sm">
              <p className="truncate text-lg font-bold leading-8 text-brand-dark">RM {sum.toFixed(2)}</p>
              <p className="text-xs text-ink/50">Jualan</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-3xl bg-white p-1 text-sm shadow-sm">
            {(
              [
                ["semua", "Semua"],
                ["belum-bayar", "Belum bayar"],
                ["belum-ambil", "Belum ambil"],
                ["hantar", `🛵 Hantar (${toDeliver.length})`],
              ] as [Filter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`rounded-full py-2.5 font-semibold transition ${
                  filter === key ? "bg-ink text-white" : "text-ink/50"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {filter === "hantar" && toDeliver.length > 0 && (
            <p className="rounded-2xl bg-sky-50 px-4 py-3 text-sm text-sky-800">
              🛵 <b>{toDeliver.length} rumah</b> perlu dihantar. Tekan <b>Tanda dah hantar</b>{" "}
              selepas setiap penghantaran.
            </p>
          )}

          {shown.length === 0 && (
            <p className="rounded-3xl bg-white p-6 text-center text-ink/50 shadow-sm">
              {filter === "hantar" ? "Semua penghantaran dah selesai 🎉" : "Tiada order."}
            </p>
          )}

          <ul className="space-y-3">
            {shown.map((o) => (
              <li key={o.id} className="rounded-3xl bg-white p-4 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand-dark">
                    {o.customer_name.trim().charAt(0).toUpperCase() || "?"}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{o.customer_name}</p>
                    <p className="text-xs text-ink/50">
                      <b className="text-ink/70">{o.order_no}</b> · {ago(o.created_at)}
                    </p>
                  </div>
                  <Status o={o} />
                </div>

                <div className="my-3 border-t border-ink/5" />

                <div className="flex items-end justify-between gap-3">
                  <ul className="min-w-0 text-sm">
                    {o.order_items.map((it, i) => (
                      <li key={i}>
                        <span
                          className={`font-bold ${
                            it.points_used > 0 ? "text-amber-700" : "text-brand-dark"
                          }`}
                        >
                          {it.qty}×
                        </span>{" "}
                        {it.session_items?.menu_items?.name ?? "Menu"}
                        {it.points_used > 0 && (
                          <span className="text-xs font-semibold text-amber-700">
                            {" "}
                            🎁 tebus {it.points_used} pt
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                  <p className="shrink-0 text-lg font-bold">RM {Number(o.total).toFixed(2)}</p>
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-semibold">
                  <span className="rounded-full bg-cream px-2.5 py-1 text-ink/60">
                    {o.fulfillment === "delivery" ? "🛵 Hantar" : "🛍️ Ambil sendiri"}
                  </span>
                  <span className="rounded-full bg-cream px-2.5 py-1 text-ink/60">
                    {o.payment_method === "duitnow" ? "📱 DuitNow" : "💵 Tunai"}
                  </span>
                </div>

                {o.fulfillment === "delivery" && o.address && (
                  <div className="mt-3 rounded-2xl bg-sky-50 p-3">
                    <p className="text-sm font-semibold text-sky-900">📍 {o.address}</p>
                    <a
                      href={mapsLink(o.address)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2 inline-block rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-sky-700"
                    >
                      🗺️ Buka di Maps
                    </a>
                  </div>
                )}
                {o.fulfillment === "delivery" && !o.is_paid && o.payment_method === "cash" && (
                  <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
                    💵 Kutip tunai RM {Number(o.total).toFixed(2)}
                  </p>
                )}
                {o.notes && (
                  <p className="mt-2 rounded-2xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
                    📝 {o.notes}
                  </p>
                )}

                <div className="mt-3 flex gap-2">
                  <a
                    href={`https://wa.me/${waNumber(o.phone)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-full bg-green-50 px-3 py-2 text-xs font-semibold text-green-700"
                  >
                    💬 {o.phone}
                  </a>
                  {o.receipt_path && (
                    <button
                      onClick={() => showReceipt(o.receipt_path!)}
                      className="rounded-full bg-brand-soft px-3 py-2 text-xs font-semibold text-brand-dark"
                    >
                      📎 Lihat resit
                    </button>
                  )}
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    onClick={() => toggle(o, "is_paid")}
                    className={`rounded-2xl py-3 text-sm font-semibold transition active:scale-95 ${
                      o.is_paid ? "bg-green-500 text-white" : "border border-ink/10 text-ink/60"
                    }`}
                  >
                    {o.is_paid ? "✓ Dah bayar" : "Tanda dah bayar"}
                  </button>
                  <button
                    onClick={() => toggle(o, "is_collected")}
                    className={`rounded-2xl py-3 text-sm font-semibold transition active:scale-95 ${
                      o.is_collected ? "bg-sky-500 text-white" : "border border-ink/10 text-ink/60"
                    }`}
                  >
                    {o.fulfillment === "delivery"
                      ? o.is_collected
                        ? "✓ Dah hantar"
                        : "Tanda dah hantar"
                      : o.is_collected
                      ? "✓ Dah ambil"
                      : "Tanda dah ambil"}
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <button onClick={() => load(selected)} className={btnGhost}>
            ↻ Kemas kini sekarang
          </button>
        </>
      )}

      {receiptUrl && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-ink/90 p-4"
          onClick={() => setReceiptUrl("")}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={receiptUrl} alt="Resit" className="max-h-[80vh] max-w-full rounded-2xl bg-white" />
          <button className="mt-4 rounded-full bg-white px-8 py-3 font-semibold">Tutup</button>
        </div>
      )}
    </div>
  );
}
