"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

const WA = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";
const rm = (n: number) => `RM ${n.toFixed(2)}`;

type Props = {
  orderId: string;
  orderNo: string;
  total: number;
  pointsUsed: number;
  payment: "duitnow" | "cash";
  name: string;
  summary: string;
};

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-3">
      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand text-sm font-bold text-white">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="mb-2 mt-0.5 font-semibold">{title}</p>
        {children}
      </div>
    </li>
  );
}

export default function OrderDone({
  orderId,
  orderNo,
  total,
  pointsUsed,
  payment,
  name,
  summary,
}: Props) {
  const [status, setStatus] = useState<"idle" | "uploading" | "done" | "error">("idle");
  const [msg, setMsg] = useState("");

  async function upload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setStatus("error");
      setMsg("Fail terlalu besar (maksimum 5 MB).");
      return;
    }
    setStatus("uploading");
    setMsg("");

    const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
    const path = `${orderId}/resit.${ext}`;

    const { error } = await supabase.storage
      .from("receipts")
      .upload(path, file, { contentType: file.type });
    if (error) {
      setStatus("error");
      setMsg("Gagal muat naik: " + error.message);
      return;
    }

    const { error: err2 } = await supabase.rpc("attach_receipt", {
      p_order_id: orderId,
      p_path: path,
    });
    if (err2) {
      setStatus("error");
      setMsg("Resit dimuat naik tapi gagal disimpan: " + err2.message);
      return;
    }
    setStatus("done");
  }

  const text =
    `Salam, saya nak sahkan order *${orderNo}*.\n` +
    `Nama: ${name}\n` +
    `Jumlah: RM ${total.toFixed(2)}\n` +
    (pointsUsed > 0 ? `Point digunakan: ${pointsUsed}\n` : "") +
    `Bayaran: ${total === 0 ? "Tiada (tebus point)" : payment === "cash" ? "Tunai" : "DuitNow"}\n\n` +
    summary;
  const waLink = `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;

  return (
    <div className="space-y-4 pb-10">
      <section className="rounded-[2rem] bg-white p-6 text-center shadow-sm">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-green-100 text-3xl font-bold text-green-600">
          ✓
        </div>
        <h2 className="mt-3 font-display text-2xl font-bold">Order diterima!</h2>
        <p className="mt-1 text-sm text-ink/60">Terima kasih, {name} 🙏</p>

        <div className="mt-5 grid grid-cols-2 divide-x divide-dashed divide-ink/15 rounded-2xl bg-cream py-4">
          <div>
            <p className="text-xs text-ink/50">No. order</p>
            <p className="font-display text-3xl font-bold text-brand">{orderNo}</p>
          </div>
          <div>
            <p className="text-xs text-ink/50">Jumlah</p>
            <p className="mt-1 text-2xl font-bold">{rm(total)}</p>
          </div>
        </div>
        {pointsUsed > 0 && (
          <p className="mt-3 rounded-2xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
            🎁 {pointsUsed} point digunakan
          </p>
        )}
      </section>

      {total === 0 ? (
        <section className="flex items-center gap-4 rounded-[2rem] bg-white p-5 shadow-sm">
          <span className="text-3xl">🎁</span>
          <p className="text-sm text-ink/70">Tiada bayaran diperlukan. Order ini ditebus dengan point.</p>
        </section>
      ) : payment === "duitnow" ? (
        <section className="rounded-[2rem] bg-white p-6 shadow-sm">
          <h3 className="font-display text-xl font-bold">Cara bayar</h3>
          <ol className="mt-4 space-y-6">
            <Step n={1} title="Screenshot QR ini">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/duitnow-qr.png"
                alt="QR DuitNow"
                className="w-full max-w-60 rounded-2xl border border-ink/10 bg-white p-3"
              />
            </Step>

            <Step n={2} title="Bayar dalam app bank">
              <div className="rounded-2xl bg-amber-50 p-3 text-sm text-amber-900">
                Letak <b>{orderNo}</b> dalam ruang <b>Recipient Reference</b> atau{" "}
                <b>Payment Details</b> supaya bayaran anda mudah disemak.
              </div>
            </Step>

            <Step n={3} title="Muat naik resit">
              {status === "done" ? (
                <p className="rounded-2xl bg-green-50 p-4 text-sm font-semibold text-green-700">
                  ✓ Resit diterima. Terima kasih!
                </p>
              ) : (
                <label className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-brand/40 bg-brand-soft/50 p-5 text-center transition active:scale-[0.98]">
                  <span className="text-2xl">{status === "uploading" ? "⏳" : "📎"}</span>
                  <span className="font-semibold text-brand-dark">
                    {status === "uploading" ? "Memuat naik..." : "Tekan untuk pilih gambar resit"}
                  </span>
                  <span className="text-xs text-ink/50">PNG / JPG, maksimum 5 MB</span>
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={upload}
                    disabled={status === "uploading"}
                    className="hidden"
                  />
                </label>
              )}
              {msg && <p className="mt-2 text-sm text-red-600">{msg}</p>}
            </Step>
          </ol>
        </section>
      ) : (
        <section className="flex items-center gap-4 rounded-[2rem] bg-white p-5 shadow-sm">
          <span className="text-3xl">💵</span>
          <p className="text-sm text-ink/70">Bayar tunai semasa ambil atau semasa order dihantar.</p>
        </section>
      )}

      <a
        href={waLink}
        target="_blank"
        rel="noopener noreferrer"
        className="flex items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 py-4 font-semibold text-white shadow-lg shadow-green-500/25 transition active:scale-95"
      >
        💬 Hantar pengesahan ke WhatsApp
      </a>

      <button
        onClick={() => window.location.reload()}
        className="w-full py-2 text-sm font-semibold text-ink/50"
      >
        + Order lagi
      </button>
    </div>
  );
}
