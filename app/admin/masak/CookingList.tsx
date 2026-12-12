"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import { SessionSelect, useSessions } from "../SessionSelect";

type Row = { name: string; total_qty: number };

export default function CookingList() {
  const { sessions, selected, setSelected, loaded } = useSessions();
  const [rows, setRows] = useState<Row[]>([]);
  const [orderCount, setOrderCount] = useState(0);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState("");

  const load = useCallback(async (id: string) => {
    if (!id) return;
    const [list, ord] = await Promise.all([
      supabase.rpc("get_cooking_list", { p_session_id: id }),
      supabase
        .from("orders")
        .select("id", { count: "exact", head: true })
        .eq("session_id", id),
    ]);
    if (list.error) {
      setError("Gagal memuatkan: " + list.error.message);
      return;
    }
    setError("");
    setRows((list.data ?? []) as Row[]);
    setOrderCount(ord.count ?? 0);
    setUpdated(
      new Date().toLocaleTimeString("ms-MY", {
        timeZone: "Asia/Kuala_Lumpur",
        hour: "2-digit",
        minute: "2-digit",
      })
    );
  }, []);

  useEffect(() => {
    load(selected);
    const t = setInterval(() => load(selected), 30000);
    return () => clearInterval(t);
  }, [selected, load]);

  const totalQty = rows.reduce((a, r) => a + Number(r.total_qty), 0);

  return (
    <div className="space-y-5 pb-10">
      <Link href="/admin" className="text-sm text-gray-400">
        ← Kembali
      </Link>
      <h2 className="text-lg font-semibold">Senarai masak</h2>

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
            {orderCount} order · {totalQty} bungkus · dikemas kini {updated}
          </p>

          <ul className="space-y-3">
            {rows.map((r) => (
              <li
                key={r.name}
                className="flex items-center justify-between rounded-xl border p-4"
              >
                <span className="text-lg font-medium">{r.name}</span>
                <span className="text-4xl font-bold">{Number(r.total_qty)}</span>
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
    </div>
  );
}