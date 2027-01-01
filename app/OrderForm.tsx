"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { supabase } from "@/lib/supabase";
import OrderDone from "./OrderDone";
import { useProfile } from "./CustomerGuard";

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

const rm = (n: number) => `RM ${n.toFixed(2)}`;

const input =
  "w-full rounded-2xl border border-ink/10 bg-white px-4 py-3.5 text-base outline-none transition placeholder:text-ink/35 focus:border-brand focus:ring-4 focus:ring-brand/15";

function Label({ children }: { children: React.ReactNode }) {
  return <span className="mb-1.5 block text-sm font-semibold text-ink/70">{children}</span>;
}

function Choice({
  active,
  onClick,
  icon,
  title,
  sub,
}: {
  active: boolean;
  onClick: () => void;
  icon: string;
  title: string;
  sub?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex flex-col items-start gap-0.5 rounded-2xl border-2 p-3.5 text-left transition active:scale-[0.98] ${
        active ? "border-brand bg-brand-soft" : "border-transparent bg-white shadow-sm"
      }`}
    >
      <span className="text-2xl">{icon}</span>
      <span className={`mt-1 font-semibold ${active ? "text-brand-dark" : ""}`}>{title}</span>
      {sub && <span className="text-xs text-ink/50">{sub}</span>}
    </button>
  );
}

function BottomBar({
  label,
  total,
  button,
  onClick,
  disabled,
}: {
  label: string;
  total: number;
  button: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-20 bg-linear-to-t from-cream via-cream/90 to-transparent px-4 pt-6 pb-[max(1rem,env(safe-area-inset-bottom))]">
      <div className="mx-auto flex max-w-md items-center justify-between gap-3 rounded-full bg-ink p-2 pl-6 text-white shadow-xl shadow-ink/20">
        <div className="min-w-0">
          <p className="truncate text-xs text-white/60">{label}</p>
          <p className="text-lg font-bold leading-tight">{rm(total)}</p>
        </div>
        <button
          onClick={onClick}
          disabled={disabled}
          className="shrink-0 rounded-full bg-brand px-6 py-3.5 font-semibold text-white transition active:scale-95 disabled:bg-white/15 disabled:text-white/40"
        >
          {button}
        </button>
      </div>
    </div>
  );
}

export default function OrderForm({ items }: { items: MenuItem[] }) {
  const profile = useProfile();
  const [step, setStep] = useState<Step>("menu");
  const [qty, setQty] = useState<Record<string, number>>({});
  // Nama & telefon diisi automatik daripada profil akaun
  const [name, setName] = useState(profile?.full_name ?? "");
  const [phone, setPhone] = useState(profile?.phone ?? "");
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
  const errorRef = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error) errorRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }, [error]);

  const first = items[0];
  const closes = new Date(first.closes_at).toLocaleString("ms-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
  const fee = Number(first.delivery_fee);

  function go(next: Step) {
    setStep(next);
    window.scrollTo({ top: 0 });
  }

  function change(id: string, delta: number, limit: number) {
    setQty((prev) => {
      const next = Math.min(limit, Math.max(0, (prev[id] ?? 0) + delta));
      return { ...prev, [id]: next };
    });
  }

  const chosen = items.filter((it) => (qty[it.session_item_id] ?? 0) > 0);
  const subtotal = chosen.reduce(
    (sum, it) => sum + qty[it.session_item_id] * Number(it.price),
    0
  );
  const deliveryFee = fulfillment === "delivery" ? fee : 0;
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

    const lines = chosen.map((it) => ({
      session_item_id: it.session_item_id,
      qty: qty[it.session_item_id],
    }));
    const summary = chosen.map((it) => `- ${qty[it.session_item_id]}x ${it.name}`).join("\n");

    startTransition(async () => {
      // Dipanggil dari browser supaya database tahu siapa yang log masuk
      const { data, error } = await supabase.rpc("place_order", {
        p_session_id: first.session_id,
        p_name: name.trim(),
        p_phone: cleanPhone,
        p_address: address.trim(),
        p_fulfillment: fulfillment,
        p_payment_method: payment,
        p_notes: notes.trim(),
        p_items: lines,
      });
      if (error) {
        setError(error.message);
        return;
      }
      const row = (Array.isArray(data) ? data[0] : data) as {
        order_id: string;
        order_no: string;
        total: number;
      };
      setResult({ orderId: row.order_id, orderNo: row.order_no, total: Number(row.total), summary });
      go("done");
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
      <div className="pb-36">
        <div className="mb-5 flex items-center gap-3">
          <button
            onClick={() => go("menu")}
            className="grid h-11 w-11 place-items-center rounded-full bg-white text-2xl shadow-sm active:scale-95"
            aria-label="Kembali ke menu"
          >
            ‹
          </button>
          <h2 className="font-display text-2xl font-bold">Butiran order</h2>
        </div>

        <section className="rounded-3xl bg-white p-5 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-ink/60">Ringkasan</p>
          <ul className="space-y-2 text-sm">
            {chosen.map((it) => (
              <li key={it.session_item_id} className="flex justify-between gap-3">
                <span>
                  <span className="font-bold text-brand-dark">{qty[it.session_item_id]}×</span>{" "}
                  {it.name}
                </span>
                <span className="font-medium">
                  {rm(qty[it.session_item_id] * Number(it.price))}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-1.5 border-t border-dashed border-ink/15 pt-4 text-sm">
            <div className="flex justify-between text-ink/60">
              <span>Subtotal</span>
              <span>{rm(subtotal)}</span>
            </div>
            {deliveryFee > 0 && (
              <div className="flex justify-between text-ink/60">
                <span>Caj hantar</span>
                <span>{rm(deliveryFee)}</span>
              </div>
            )}
            <div className="flex justify-between pt-1 text-base font-bold">
              <span>Jumlah</span>
              <span>{rm(grandTotal)}</span>
            </div>
          </div>
        </section>

        <section className="mt-6 space-y-5">
          <label className="block">
            <Label>Nama</Label>
            <input
              className={input}
              placeholder="Contoh: Kak Siti"
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>

          <label className="block">
            <Label>No. telefon (WhatsApp)</Label>
            <input
              className={input}
              type="tel"
              inputMode="numeric"
              autoComplete="tel"
              placeholder="0123456789"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
          </label>

          <div>
            <Label>Cara terima</Label>
            <div className="grid grid-cols-2 gap-3">
              <Choice
                active={fulfillment === "pickup"}
                onClick={() => setFulfillment("pickup")}
                icon="🛍️"
                title="Ambil sendiri"
                sub="Percuma"
              />
              <Choice
                active={fulfillment === "delivery"}
                onClick={() => setFulfillment("delivery")}
                icon="🛵"
                title="Hantar"
                sub={fee > 0 ? `+${rm(fee)}` : "Percuma"}
              />
            </div>
          </div>

          {fulfillment === "delivery" && (
            <label className="block">
              <Label>Alamat penghantaran</Label>
              <textarea
                className={input}
                placeholder="No. rumah, jalan / lorong"
                rows={2}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
              />
            </label>
          )}

          <div>
            <Label>Cara bayar</Label>
            <div className="grid grid-cols-2 gap-3">
              <Choice
                active={payment === "duitnow"}
                onClick={() => setPayment("duitnow")}
                icon="📱"
                title="DuitNow QR"
                sub="Imbas & bayar"
              />
              <Choice
                active={payment === "cash"}
                onClick={() => setPayment("cash")}
                icon="💵"
                title="Tunai"
                sub="Bayar masa terima"
              />
            </div>
          </div>

          <label className="block">
            <Label>Nota (pilihan)</Label>
            <textarea
              className={input}
              placeholder="Contoh: kurang pedas, sambal asing"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
        </section>

        {error && (
          <p ref={errorRef} className="mt-5 rounded-2xl bg-red-50 p-4 text-sm font-medium text-red-600">
            ⚠️ {error}
          </p>
        )}

        <BottomBar
          label={deliveryFee > 0 ? `${count} item · termasuk caj hantar` : `${count} item`}
          total={grandTotal}
          button={pending ? "Menghantar..." : "Hantar Order"}
          onClick={submit}
          disabled={pending}
        />
      </div>
    );
  }

  // ---------- Skrin 1: menu ----------
  return (
    <div className="pb-36">
      <section className="relative overflow-hidden rounded-[2rem] bg-brand p-6 text-white shadow-lg shadow-brand/30">
        <span
          aria-hidden
          className="pointer-events-none absolute -right-5 -top-4 text-[7.5rem] leading-none opacity-25"
        >
          🍛
        </span>
        <p className="text-sm font-medium text-white/80">Order dibuka sekarang</p>
        <h1 className="mt-1 pr-16 font-display text-3xl font-bold leading-tight">
          {first.session_title}
        </h1>
        <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold">
          <span className="rounded-full bg-white/20 px-3 py-1.5">⏰ Tutup {closes}</span>
          {fee > 0 && (
            <span className="rounded-full bg-white/20 px-3 py-1.5">🛵 Hantar {rm(fee)}</span>
          )}
        </div>
      </section>

      <div className="mb-3 mt-7 flex items-end justify-between">
        <h2 className="font-display text-2xl font-bold">Menu hari ini</h2>
        <span className="text-sm text-ink/50">{items.length} pilihan</span>
      </div>

      <ul className="space-y-3">
        {items.map((it) => {
          const q = qty[it.session_item_id] ?? 0;
          const soldOut = it.remaining !== null && it.remaining <= 0;
          const limit = Math.min(20, it.remaining ?? 20);
          return (
            <li
              key={it.session_item_id}
              className={`flex items-center gap-4 rounded-3xl bg-white p-3 pr-4 shadow-sm transition ${
                q > 0 ? "ring-2 ring-brand/40" : ""
              } ${soldOut ? "opacity-60" : ""}`}
            >
              {it.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={it.image_url}
                  alt={it.name}
                  className={`h-20 w-20 shrink-0 rounded-full object-cover shadow-md ${
                    soldOut ? "grayscale" : ""
                  }`}
                />
              ) : (
                <div className="grid h-20 w-20 shrink-0 place-items-center rounded-full bg-brand-soft text-3xl">
                  🍽️
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="font-display text-lg font-bold leading-snug">{it.name}</p>
                {it.description && (
                  <p className="line-clamp-2 text-xs text-ink/50">{it.description}</p>
                )}
                <p className="mt-1 font-bold text-brand-dark">{rm(Number(it.price))}</p>
                {it.remaining !== null && !soldOut && it.remaining <= 5 && (
                  <span className="mt-1 inline-block rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
                    Tinggal {it.remaining} sahaja
                  </span>
                )}
              </div>

              {soldOut ? (
                <span className="rounded-full bg-ink/5 px-3 py-1.5 text-xs font-bold text-ink/50">
                  Habis
                </span>
              ) : q === 0 ? (
                <button
                  onClick={() => change(it.session_item_id, 1, limit)}
                  className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-2xl text-white shadow-md shadow-brand/30 transition active:scale-90"
                  aria-label={`Tambah ${it.name}`}
                >
                  +
                </button>
              ) : (
                <div className="flex shrink-0 flex-col items-center rounded-full bg-brand-soft p-1">
                  <button
                    onClick={() => change(it.session_item_id, 1, limit)}
                    disabled={q >= limit}
                    className="grid h-9 w-9 place-items-center rounded-full bg-brand text-xl text-white transition active:scale-90 disabled:opacity-40"
                    aria-label={`Tambah ${it.name}`}
                  >
                    +
                  </button>
                  <span className="py-1 text-base font-bold text-brand-dark">{q}</span>
                  <button
                    onClick={() => change(it.session_item_id, -1, limit)}
                    className="grid h-9 w-9 place-items-center rounded-full bg-white text-xl text-brand-dark transition active:scale-90"
                    aria-label={`Kurang ${it.name}`}
                  >
                    −
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <BottomBar
        label={count > 0 ? `${count} item dipilih` : "Pilih menu dulu"}
        total={subtotal}
        button="Seterusnya →"
        onClick={() => go("details")}
        disabled={count === 0}
      />
    </div>
  );
}
