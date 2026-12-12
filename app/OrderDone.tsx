"use client";

import { useState } from "react";
import { supabase } from "@/lib/supabase";

const WA = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "";

type Props = {
  orderId: string;
  orderNo: string;
  total: number;
  payment: "duitnow" | "cash";
  name: string;
  summary: string;
};

export default function OrderDone({ orderId, orderNo, total, payment, name, summary }: Props) {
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
    `Bayaran: ${payment === "cash" ? "Tunai" : "DuitNow"}\n\n` +
    summary;
  const waLink = `https://wa.me/${WA}?text=${encodeURIComponent(text)}`;

  return (
    <div className="mt-6 space-y-5 rounded-xl border p-6 text-center">
      <div>
        <p className="text-4xl">✅</p>
        <h2 className="mt-2 text-xl font-bold">Order diterima!</h2>
        <p className="mt-3 text-sm text-gray-400">Nombor order</p>
        <p className="text-4xl font-bold">{orderNo}</p>
        <p className="mt-3 text-sm text-gray-400">Jumlah</p>
        <p className="text-2xl font-semibold">RM {total.toFixed(2)}</p>
      </div>

      {payment === "duitnow" ? (
        <div className="space-y-3 border-t pt-5">
          <p className="font-semibold">Bayar melalui DuitNow QR</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/duitnow-qr.png"
            alt="QR DuitNow"
            className="mx-auto w-56 rounded-lg bg-white p-2"
          />
          <p className="text-sm text-gray-400">
            Screenshot QR ini, bayar dalam app bank, kemudian muat naik resit di bawah.
          </p>

          {status === "done" ? (
            <p className="text-green-500">✅ Resit diterima. Terima kasih!</p>
          ) : (
            <label className="block cursor-pointer rounded-xl border border-dashed p-4">
              {status === "uploading" ? "Memuat naik..." : "📎 Muat naik resit"}
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={upload}
                disabled={status === "uploading"}
                className="hidden"
              />
            </label>
          )}
          {msg && <p className="text-sm text-red-500">{msg}</p>}
        </div>
      ) : (
        <p className="border-t pt-5 text-sm text-gray-400">
          Bayaran tunai semasa ambil atau hantar.
        </p>
      )}

      <a
        href={waLink}
        target="_blank"
        rel="noopener noreferrer"
        className="block rounded-xl bg-green-600 px-6 py-3 font-semibold text-white"
      >
        Hantar pengesahan ke WhatsApp
      </a>

      <button onClick={() => window.location.reload()} className="text-sm text-gray-400 underline">
        Order lagi
      </button>
    </div>
  );
}