"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

type Menu = { id: string; name: string; price: number };
type Session = {
  id: string;
  title: string;
  order_date: string;
  closes_at: string;
  status: "open" | "closed";
  delivery_fee: number;
};
type Pick = { checked: boolean; price: string; max: string };

const input =
  "w-full rounded-lg border bg-transparent p-3 text-base outline-none focus:border-green-500";

function fmt(iso: string) {
  return new Date(iso).toLocaleString("ms-MY", {
    timeZone: "Asia/Kuala_Lumpur",
    dateStyle: "medium",
    timeStyle: "short",
  });
}

export default function SessionManager() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [menu, setMenu] = useState<Menu[]>([]);
  const [picks, setPicks] = useState<Record<string, Pick>>({});
  const [title, setTitle] = useState("");
  const [orderDate, setOrderDate] = useState("");
  const [closesAt, setClosesAt] = useState("");
  const [deliveryFee, setDeliveryFee] = useState("2");
  const [openNow, setOpenNow] = useState(true);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [s, m] = await Promise.all([
      supabase
        .from("order_sessions")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20),
      supabase
        .from("menu_items")
        .select("id,name,price")
        .eq("is_active", true)
        .order("name"),
    ]);
    setSessions(s.data ?? []);
    setMenu(m.data ?? []);
    setPicks((prev) => {
      const next = { ...prev };
      for (const it of m.data ?? []) {
        if (!next[it.id]) {
          next[it.id] = { checked: false, price: String(it.price), max: "" };
        }
      }
      return next;
    });
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // Buka satu sesi dan tutup semua yang lain
  async function openSession(id: string) {
    await supabase.from("order_sessions").update({ status: "closed" }).neq("id", id);
    await supabase.from("order_sessions").update({ status: "open" }).eq("id", id);
  }

  async function closeSession(id: string) {
    await supabase.from("order_sessions").update({ status: "closed" }).eq("id", id);
  }

  async function toggle(s: Session) {
    if (s.status === "open") await closeSession(s.id);
    else await openSession(s.id);
    load();
  }

  function setPick(id: string, patch: Partial<Pick>) {
    setPicks((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  }

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");

    const chosen = menu.filter((m) => picks[m.id]?.checked);
    if (!title.trim()) return setMsg("Sila isi tajuk sesi.");
    if (!orderDate || !closesAt) return setMsg("Sila pilih tarikh dan masa tutup.");
    if (chosen.length === 0) return setMsg("Pilih sekurang-kurangnya satu menu.");
    for (const m of chosen) {
      const p = Number(picks[m.id].price);
      const max = picks[m.id].max;
      if (isNaN(p) || p < 0) return setMsg(`Harga ${m.name} tidak sah.`);
      if (max && (!Number.isInteger(Number(max)) || Number(max) <= 0))
        return setMsg(`Had ${m.name} mesti nombor bulat lebih daripada 0.`);
    }

    // Masa dari borang ialah waktu Malaysia (UTC+8)
    const closesIso = new Date(closesAt + "+08:00").toISOString();

    setBusy(true);
    const { data: s, error } = await supabase
      .from("order_sessions")
      .insert({
        title: title.trim(),
        order_date: orderDate,
        closes_at: closesIso,
        status: "closed",
        delivery_fee: Number(deliveryFee) || 0,
      })
      .select("id")
      .single();

    if (error || !s) {
      setBusy(false);
      return setMsg("Gagal cipta sesi: " + (error?.message ?? "tidak diketahui"));
    }

    const rows = chosen.map((m) => ({
      session_id: s.id,
      menu_item_id: m.id,
      price: Number(picks[m.id].price),
      max_qty: picks[m.id].max ? Number(picks[m.id].max) : null,
    }));
    const { error: e2 } = await supabase.from("session_items").insert(rows);
    if (e2) {
      await supabase.from("order_sessions").delete().eq("id", s.id);
      setBusy(false);
      return setMsg("Gagal simpan menu sesi: " + e2.message);
    }

    if (openNow) await openSession(s.id);

    setTitle("");
    setOrderDate("");
    setClosesAt("");
    setPicks((prev) => {
      const next: Record<string, Pick> = {};
      for (const m of menu) next[m.id] = { checked: false, price: String(m.price), max: "" };
      return { ...prev, ...next };
    });
    setBusy(false);
    setMsg(openNow ? "✅ Sesi dicipta dan dibuka." : "✅ Sesi dicipta (belum dibuka).");
    load();
  }

  return (
    <div className="space-y-8 pb-10">
      <Link href="/admin" className="text-sm text-gray-400">
        ← Kembali
      </Link>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Sesi terkini</h2>
        {sessions.length === 0 && <p className="text-gray-400">Belum ada sesi.</p>}
        <ul className="space-y-3">
          {sessions.map((s) => {
            const expired = new Date(s.closes_at) < new Date();
            return (
              <li key={s.id} className="rounded-xl border p-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-semibold">{s.title}</p>
                    <p className="text-sm text-gray-400">Tutup {fmt(s.closes_at)}</p>
                    <p className="mt-1 text-sm">
                      {s.status === "open" && !expired && (
                        <span className="text-green-500">● Dibuka</span>
                      )}
                      {s.status === "open" && expired && (
                        <span className="text-orange-500">● Tamat masa</span>
                      )}
                      {s.status === "closed" && (
                        <span className="text-gray-400">● Ditutup</span>
                      )}
                    </p>
                  </div>
                  <button
                    onClick={() => toggle(s)}
                    className="shrink-0 rounded-lg border px-3 py-2 text-sm"
                  >
                    {s.status === "open" ? "Tutup" : "Buka"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Cipta sesi baru</h2>
        <form onSubmit={create} className="space-y-3">
          <input
            className={input}
            placeholder="Tajuk, contoh: Sarapan Sabtu 20 Dis"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <label className="block text-sm text-gray-400">
            Tarikh makanan
            <input
              type="date"
              className={input + " mt-1"}
              value={orderDate}
              onChange={(e) => setOrderDate(e.target.value)}
            />
          </label>
          <label className="block text-sm text-gray-400">
            Order tutup pada (waktu Malaysia)
            <input
              type="datetime-local"
              className={input + " mt-1"}
              value={closesAt}
              onChange={(e) => setClosesAt(e.target.value)}
            />
          </label>
          <label className="block text-sm text-gray-400">
            Caj hantar (RM)
            <input
              type="number"
              step="0.5"
              min="0"
              className={input + " mt-1"}
              value={deliveryFee}
              onChange={(e) => setDeliveryFee(e.target.value)}
            />
          </label>

          <p className="pt-2 font-medium">Menu untuk sesi ini</p>
          <div className="space-y-2">
            {menu.map((m) => {
              const p = picks[m.id];
              if (!p) return null;
              return (
                <div key={m.id} className="rounded-xl border p-3">
                  <label className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      className="h-5 w-5"
                      checked={p.checked}
                      onChange={(e) => setPick(m.id, { checked: e.target.checked })}
                    />
                    <span className="font-medium">{m.name}</span>
                  </label>
                  {p.checked && (
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      <label className="text-xs text-gray-400">
                        Harga (RM)
                        <input
                          type="number"
                          step="0.5"
                          min="0"
                          className={input + " mt-1"}
                          value={p.price}
                          onChange={(e) => setPick(m.id, { price: e.target.value })}
                        />
                      </label>
                      <label className="text-xs text-gray-400">
                        Had (kosong = tiada)
                        <input
                          type="number"
                          min="1"
                          className={input + " mt-1"}
                          value={p.max}
                          onChange={(e) => setPick(m.id, { max: e.target.value })}
                        />
                      </label>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <label className="flex items-center gap-3 pt-2">
            <input
              type="checkbox"
              className="h-5 w-5"
              checked={openNow}
              onChange={(e) => setOpenNow(e.target.checked)}
            />
            <span>Buka terus selepas cipta (sesi lain akan ditutup)</span>
          </label>

          {msg && <p className={msg.startsWith("✅") ? "text-green-500" : "text-red-500"}>{msg}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-green-600 px-6 py-3 font-semibold text-white disabled:opacity-40"
          >
            {busy ? "Sila tunggu..." : "Cipta sesi"}
          </button>
        </form>
      </section>
    </div>
  );
}