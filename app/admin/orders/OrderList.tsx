"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { SessionSelect, useSessions } from "../SessionSelect";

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
    session_items: { menu_items: { name: string } | null } | null;
  }[];
};

type Filter = "semua" | "belum-bayar" | "belum-ambil";

function waNumber(phone: string) {
  return phone.startsWith("0") ? "6" + phone : phone;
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
      .select(
        "*, order_items(qty, unit_price, session_items(menu_items(name)))"
      )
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
    const { data, error } = await supabase.storage
      .from("receipts")
      .createSignedUrl(path, 120);
    if (error || !data) {
      setError("Gagal buka resit: " + (error?.message ?? "tidak diketahui"));
      return;
    }
    setReceiptUrl(data.signedUrl);
  }

  const shown = orders.filter((o) =>
    filter === "belum-bayar" ? !o.is_paid : filter === "belum-ambil" ? !o.is_collected : true
  );
  const paidCount = orders.filter((o) => o.is_paid).length;
  const sum = orders.reduce((a, o) => a + Number(o.total), 0);

  return (
    <div className="space-y-5 pb-10">
      <Link href="/admin" className="text-sm text-gray-400">
        ← Kembali
      </Link>
      <h2 className="text-lg font-semibold">Senarai order</h2>

      {loaded && sessions.length === 0 && (
        <p className="text-gray-400">Belum ada sesi order.</p>
      )}

      {sessions.length > 0 && (
        <SessionSelect sessions={sessions} selected={selected} onChange={setSelected} />
      )}

      {error && <p className="text-red-500">{error}</p>}

      {sessions.length > 0 && (
        <>
          <p className="text-sm text-gray-400">
            {orders.length} order · {paidCount} dah bayar · jumlah RM {sum.toFixed(2)}
          </p>

          <div className="grid grid-cols-3 gap-2 text-sm">
            {(
              [
                ["semua", "Semua"],
                ["belum-bayar", "Belum bayar"],
                ["belum-ambil", "Belum ambil"],
              ] as [Filter, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`rounded-lg border p-2 ${
                  filter === key ? "border-green-500 bg-green-500/10" : ""
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {shown.length === 0 && <p className="text-gray-400">Tiada order.</p>}

          <ul className="space-y-3">
            {shown.map((o) => (
              <li key={o.id} className="space-y-2 rounded-xl border p-4">
                <div className="flex items-start justify-between">
                  <div>
                    <p className="text-xl font-bold">
                      {o.order_no} · {o.customer_name}
                    </p>
                    <a
                      href={`https://wa.me/${waNumber(o.phone)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm text-green-500 underline"
                    >
                      {o.phone}
                    </a>
                  </div>
                  <p className="text-lg font-semibold">RM {Number(o.total).toFixed(2)}</p>
                </div>

                <ul className="text-sm">
                  {o.order_items.map((it, i) => (
                    <li key={i}>
                      {it.qty}x {it.session_items?.menu_items?.name ?? "Menu"}
                    </li>
                  ))}
                </ul>

                <p className="text-sm text-gray-400">
                  {o.fulfillment === "delivery" ? `Hantar: ${o.address}` : "Ambil sendiri"} ·{" "}
                  {o.payment_method === "duitnow" ? "DuitNow" : "Tunai"}
                </p>
                {o.notes && <p className="text-sm text-orange-400">Nota: {o.notes}</p>}

                {o.receipt_path && (
                  <button
                    onClick={() => showReceipt(o.receipt_path!)}
                    className="rounded-lg border px-3 py-1 text-sm"
                  >
                    📎 Lihat resit
                  </button>
                )}

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    onClick={() => toggle(o, "is_paid")}
                    className={`rounded-lg border p-3 font-medium ${
                      o.is_paid ? "border-green-500 bg-green-500/20" : ""
                    }`}
                  >
                    {o.is_paid ? "✅ Dah bayar" : "Belum bayar"}
                  </button>
                  <button
                    onClick={() => toggle(o, "is_collected")}
                    className={`rounded-lg border p-3 font-medium ${
                      o.is_collected ? "border-green-500 bg-green-500/20" : ""
                    }`}
                  >
                    {o.is_collected ? "✅ Dah ambil" : "Belum ambil"}
                  </button>
                </div>
              </li>
            ))}
          </ul>

          <button
            onClick={() => load(selected)}
            className="w-full rounded-xl border px-4 py-3"
          >
            Kemas kini sekarang
          </button>
        </>
      )}

      {receiptUrl && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-black/90 p-4"
          onClick={() => setReceiptUrl("")}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={receiptUrl}
            alt="Resit"
            className="max-h-[80vh] max-w-full rounded-lg bg-white"
          />
          <button className="mt-4 rounded-xl border px-6 py-3 text-white">Tutup</button>
        </div>
      )}
    </div>
  );
}