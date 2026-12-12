"use client";

import { useState, useTransition } from "react";
import { placeOrder } from "./actions";
import OrderDone from "./OrderDone";

export type MenuItem = {
  session_id: string;
  session_title: string;
  closes_at: string;
  delivery_fee: number;
  session_item_id: string;
  name: string;
  description: string | null;
  image_url: string | null;
  price: number;
  max_qty: number | null;
  remaining: number | null;
};

type Step = "menu" | "details" | "done";

const input =
  "w-full rounded-lg border bg-transparent p-3 text-base outline-none focus:border-green-500";

export default function OrderForm({ items }: { items: MenuItem[] }) {
  const [step, setStep] = useState<Step>("menu");
  const [qty, setQty] = useState<Record<string, number>>({});
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [fulfillment, setFulfillment] = useState<"pickup" | "delivery">("pickup");
  const [address, setAddress] = useState("");
  const [payment, setPayment] = useState<"duitnow" | "cash">("duitnow");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    orderId: string;
    orderNo: string;
    total: number;
    summary: string;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  const first = items[0];
  const closes = new Date(first.closes_at).toLocaleString("ms-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    dateStyle: "medium",
    timeStyle: "short",
  });

  function change(id: string, delta: number, limit: number) {
    setQty((prev) => {
      const next = Math.min(limit, Math.max(0, (prev[id] ?? 0) + delta));
      return { ...prev, [id]: next };
    });
  }

  const subtotal = items.reduce(
    (sum, it) => sum + (qty[it.session_item_id] ?? 0) * Number(it.price),
    0
  );
  const deliveryFee = fulfillment === "delivery" ? Number(first.delivery_fee) : 0;
  const grandTotal = subtotal + deliveryFee;
  const count = Object.values(qty).reduce((a, b) => a + b, 0);

  function submit() {
    setError("");
    const cleanPhone = phone.replace(/\D/g, "");
    if (!name.trim()) return setError("Sila isi nama.");
    if (!/^6?01\d{8,9}$/.test(cleanPhone))
      return setError("Nombor telefon tidak sah. Contoh: 0123456789");
    if (fulfillment === "delivery" && !address.trim())
      return setError("Sila isi alamat untuk penghantaran.");

    const lines = items
      .filter((it) => (qty[it.session_item_id] ?? 0) > 0)
      .map((it) => ({ session_item_id: it.session_item_id, qty: qty[it.session_item_id] }));

    const summary = items
      .filter((it) => (qty[it.session_item_id] ?? 0) > 0)
      .map((it) => `- ${qty[it.session_item_id]}x ${it.name}`)
      .join("\n");

    startTransition(async () => {
      const res = await placeOrder({
        sessionId: first.session_id,
        name: name.trim(),
        phone: cleanPhone,
        fulfillment,
        address: address.trim(),
        payment,
        notes: notes.trim(),
        items: lines,
      });
      if (res.ok) {
        setResult({
          orderId: res.orderId,
          orderNo: res.orderNo,
          total: res.total,
          summary,
        });
        setStep("done");
      } else {
        setError(res.message);
      }
    });
  }

  // ---------- Skrin 3: berjaya ----------
  if (step === "done" && result) {
    return (
      <OrderDone
        orderId={result.orderId}
        orderNo={result.orderNo}
        total={result.total}
        payment={payment}
        name={name.trim()}
        summary={result.summary}
      />
    );
  }

  // ---------- Skrin 2: butiran ----------
  if (step === "details") {
    return (
      <div className="pb-28">
        <button onClick={() => setStep("menu")} className="mb-4 text-sm text-gray-400">
          ← Kembali ke menu
        </button>
        <h2 className="mb-3 text-lg font-semibold">Butiran anda</h2>

        <div className="space-y-3">
          <input
            className={input}
            placeholder="Nama"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <input
            className={input}
            placeholder="No. telefon (contoh 0123456789)"
            inputMode="numeric"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />

          <div className="grid grid-cols-2 gap-2">
            {(["pickup", "delivery"] as const).map((f) => (
              <button
                key={f}
                onClick={() => setFulfillment(f)}
                className={`rounded-lg border p-3 ${
                  fulfillment === f ? "border-green-500 bg-green-500/10" : ""
                }`}
              >
                {f === "pickup" ? "Ambil sendiri" : "Hantar"}
              </button>
            ))}
          </div>

          {fulfillment === "delivery" && (
            <textarea
              className={input}
              placeholder="Alamat penghantaran (no. rumah, lorong)"
              rows={2}
              value={address}
              onChange={(e) => setAddress(e.target.value)}
            />
          )}

          <div className="grid grid-cols-2 gap-2">
            {(["duitnow", "cash"] as const).map((p) => (
              <button
                key={p}
                onClick={() => setPayment(p)}
                className={`rounded-lg border p-3 ${
                  payment === p ? "border-green-500 bg-green-500/10" : ""
                }`}
              >
                {p === "duitnow" ? "DuitNow QR" : "Tunai"}
              </button>
            ))}
          </div>

          <textarea
            className={input}
            placeholder="Nota (pilihan), contoh: kurang pedas"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        {error && <p className="mt-3 text-red-500">{error}</p>}

        <div className="fixed inset-x-0 bottom-0 border-t bg-black/90 p-4">
          <div className="mx-auto flex max-w-md items-center justify-between">
            <div>
              <p className="text-sm text-gray-400">
                {deliveryFee > 0
                  ? `termasuk caj hantar RM ${deliveryFee.toFixed(2)}`
                  : `${count} item`}
              </p>
              <p className="text-xl font-bold">RM {grandTotal.toFixed(2)}</p>
            </div>
            <button
              onClick={submit}
              disabled={pending}
              className="rounded-xl bg-green-600 px-6 py-3 font-semibold text-white disabled:opacity-40"
            >
              {pending ? "Menghantar..." : "Hantar Order"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ---------- Skrin 1: menu ----------
  return (
    <div className="pb-28">
      <p className="mb-4 text-sm text-gray-500">
        {first.session_title} · Order tutup {closes}
      </p>

      <ul className="space-y-3">
        {items.map((it) => {
          const q = qty[it.session_item_id] ?? 0;
          const soldOut = it.remaining !== null && it.remaining <= 0;
          const limit = Math.min(20, it.remaining ?? 20);
          return (
            <li
              key={it.session_item_id}
              className="flex items-center justify-between rounded-xl border p-4"
            >
              <div className="flex items-center gap-3 pr-3">
                {it.image_url && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={it.image_url}
                    alt={it.name}
                    className="h-16 w-16 shrink-0 rounded-lg object-cover"
                  />
                )}
                <div>
                  <p className="text-lg font-semibold">{it.name}</p>
                  {it.description && (
                    <p className="text-sm text-gray-500">{it.description}</p>
                  )}
                  <p className="mt-1 font-medium">RM {Number(it.price).toFixed(2)}</p>
                  {it.remaining !== null && !soldOut && it.remaining <= 5 && (
                    <p className="text-sm text-orange-600">Tinggal {it.remaining} sahaja</p>
                  )}
                  {soldOut && <p className="text-sm text-red-600">Habis</p>}
                </div>
              </div>

              {!soldOut && (
                <div className="flex items-center gap-3">
                  <button
                    onClick={() => change(it.session_item_id, -1, limit)}
                    className="h-10 w-10 rounded-full border text-xl"
                    aria-label={`Kurang ${it.name}`}
                  >
                    −
                  </button>
                  <span className="w-6 text-center text-lg">{q}</span>
                  <button
                    onClick={() => change(it.session_item_id, 1, limit)}
                    className="h-10 w-10 rounded-full border text-xl"
                    aria-label={`Tambah ${it.name}`}
                  >
                    +
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <div className="fixed inset-x-0 bottom-0 border-t bg-black/90 p-4">
        <div className="mx-auto flex max-w-md items-center justify-between">
          <div>
            <p className="text-sm text-gray-400">{count} item</p>
            <p className="text-xl font-bold">RM {subtotal.toFixed(2)}</p>
          </div>
          <button
            onClick={() => setStep("details")}
            disabled={count === 0}
            className="rounded-xl bg-green-600 px-6 py-3 font-semibold text-white disabled:opacity-40"
          >
            Seterusnya
          </button>
        </div>
      </div>
    </div>
  );
}