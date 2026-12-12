"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { SessionSelect, useSessions } from "../SessionSelect";
import { PageTitle, Msg, btnGhost } from "../ui";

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
    <div className="space-y-5">
      <PageTitle title="Senarai masak" sub="Auto kemas kini setiap 30 saat" />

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
          <div className="grid grid-cols-2 gap-3">
            <div className="rounded-3xl bg-brand p-4 text-white shadow-md shadow-brand/30">
              <p className="text-sm text-white/80">Jumlah bungkus</p>
              <p className="text-4xl font-bold">{totalQty}</p>
            </div>
            <div className="rounded-3xl bg-white p-4 shadow-sm">
              <p className="text-sm text-ink/50">Order</p>
              <p className="text-4xl font-bold">{orderCount}</p>
            </div>
          </div>

          {rows.length === 0 && (
            <p className="rounded-3xl bg-white p-6 text-center text-ink/50 shadow-sm">
              Belum ada order untuk sesi ini.
            </p>
          )}

          <ul className="space-y-3">
            {rows.map((r) => (
              <li
                key={r.name}
                className="flex items-center justify-between gap-3 rounded-3xl bg-white p-4 pl-5 shadow-sm"
              >
                <span className="font-display text-xl font-bold">{r.name}</span>
                <span className="grid h-16 min-w-16 place-items-center rounded-2xl bg-brand-soft px-3 text-4xl font-bold text-brand-dark">
                  {Number(r.total_qty)}
                </span>
              </li>
            ))}
          </ul>

          <p className="text-center text-xs text-ink/40">Dikemas kini {updated}</p>
          <button onClick={() => load(selected)} className={btnGhost}>
            ↻ Kemas kini sekarang
          </button>
        </>
      )}
    </div>
  );
}