"use client";

import { useState } from "react";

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

export default function OrderForm({ items }: { items: MenuItem[] }) {
  const [qty, setQty] = useState<Record<string, number>>({});

  const closes = new Date(items[0].closes_at).toLocaleString("ms-MY", {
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

  const total = items.reduce(
    (sum, it) => sum + (qty[it.session_item_id] ?? 0) * Number(it.price),
    0
  );
  const count = Object.values(qty).reduce((a, b) => a + b, 0);

  return (
    <div className="pb-28">
      <p className="mb-4 text-sm text-gray-500">
        {items[0].session_title} · Order tutup {closes}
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
              <div className="pr-3">
                <p className="text-lg font-semibold">{it.name}</p>
                {it.description && (
                  <p className="text-sm text-gray-500">{it.description}</p>
                )}
                <p className="mt-1 font-medium">RM {Number(it.price).toFixed(2)}</p>
                {it.remaining !== null && !soldOut && it.remaining <= 5 && (
                  <p className="text-sm text-orange-600">
                    Tinggal {it.remaining} sahaja
                  </p>
                )}
                {soldOut && <p className="text-sm text-red-600">Habis</p>}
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
            <p className="text-xl font-bold">RM {total.toFixed(2)}</p>
          </div>
          <button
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