"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { PageTitle, Label, Pill, Msg, input, card, btnPrimary } from "../ui";

type Menu = { id: string; name: string; price: number };
type Session = {
  id: string;
  title: string;
  order_date: string;
  closes_at: string;
  status: "open" | "closed";
  delivery_fee: number;
  allow_redeem: boolean;
};
type Pick = { checked: boolean; price: string; max: string; points: string };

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
  const [allowRedeem, setAllowRedeem] = useState(false);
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
          next[it.id] = { checked: false, price: String(it.price), max: "", points: "" };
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
      const pts = picks[m.id].points;
      if (allowRedeem && pts && (!Number.isInteger(Number(pts)) || Number(pts) <= 0))
        return setMsg(`Harga point ${m.name} mesti nombor bulat lebih daripada 0.`);
    }
    if (allowRedeem && !chosen.some((m) => picks[m.id].points))
      return setMsg("Tebus point dihidupkan: isi harga point untuk sekurang-kurangnya satu menu.");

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
        allow_redeem: allowRedeem,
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
      points_cost: allowRedeem && picks[m.id].points ? Number(picks[m.id].points) : null,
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
    setAllowRedeem(false);
    setPicks((prev) => {
      const next: Record<string, Pick> = {};
      for (const m of menu)
        next[m.id] = { checked: false, price: String(m.price), max: "", points: "" };
      return { ...prev, ...next };
    });
    setBusy(false);
    setMsg(openNow ? "✅ Sesi dicipta dan dibuka." : "✅ Sesi dicipta (belum dibuka).");
    load();
  }

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <PageTitle title="Sesi order" sub="Hanya satu sesi boleh dibuka pada satu masa" />
        {sessions.length === 0 && (
          <p className="rounded-3xl bg-white p-6 text-center text-ink/50 shadow-sm">
            Belum ada sesi.
          </p>
        )}
        <ul className="space-y-3">
          {sessions.map((s) => {
            const expired = new Date(s.closes_at) < new Date();
            const live = s.status === "open" && !expired;
            return (
              <li
                key={s.id}
                className={`rounded-3xl bg-white p-4 shadow-sm ${live ? "ring-2 ring-green-400" : ""}`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="mb-1 flex flex-wrap gap-1">
                      {live && <Pill tone="green">● Dibuka</Pill>}
                      {s.status === "open" && expired && <Pill tone="amber">Tamat masa</Pill>}
                      {s.status === "closed" && <Pill tone="gray">Ditutup</Pill>}
                      {s.allow_redeem && <Pill tone="amber">🎁 Tebus point</Pill>}
                    </div>
                    <p className="truncate font-semibold">{s.title}</p>
                    <p className="text-xs text-ink/50">Tutup {fmt(s.closes_at)}</p>
                  </div>
                  <button
                    onClick={() => toggle(s)}
                    className={`shrink-0 rounded-full px-5 py-2.5 text-sm font-semibold transition active:scale-95 ${
                      s.status === "open"
                        ? "border border-ink/10 bg-white text-ink/70"
                        : "bg-brand text-white shadow-md shadow-brand/30"
                    }`}
                  >
                    {s.status === "open" ? "Tutup" : "Buka"}
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="space-y-4">
        <PageTitle title="Cipta sesi baru" />
        <form onSubmit={create} className="space-y-5">
          <div className={`${card} space-y-4`}>
            <label className="block">
              <Label>Tajuk sesi</Label>
              <input
                className={input}
                placeholder="Contoh: Sarapan Sabtu 20 Dis"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>
            <label className="block">
              <Label>Tarikh makanan</Label>
              <input
                type="date"
                className={input}
                value={orderDate}
                onChange={(e) => setOrderDate(e.target.value)}
              />
            </label>
            <label className="block">
              <Label>Order tutup pada (waktu Malaysia)</Label>
              <input
                type="datetime-local"
                className={input}
                value={closesAt}
                onChange={(e) => setClosesAt(e.target.value)}
              />
            </label>
            <label className="block">
              <Label>Caj hantar (RM)</Label>
              <input
                type="number"
                step="0.5"
                min="0"
                className={input}
                value={deliveryFee}
                onChange={(e) => setDeliveryFee(e.target.value)}
              />
            </label>
          </div>

          <label
            className={`flex items-start gap-3 rounded-3xl border-2 p-4 transition ${
              allowRedeem ? "border-amber-400 bg-amber-50" : "border-transparent bg-white shadow-sm"
            }`}
          >
            <input
              type="checkbox"
              className="mt-0.5 h-5 w-5 accent-amber-500"
              checked={allowRedeem}
              onChange={(e) => setAllowRedeem(e.target.checked)}
            />
            <span>
              <span className="block font-semibold">🎁 Hari tebus point</span>
              <span className="block text-xs text-ink/60">
                Customer boleh tebus menu dengan point dalam sesi ini. Isi harga point pada menu
                yang boleh ditebus.
              </span>
            </span>
          </label>

          <div>
            <Label>Menu untuk sesi ini</Label>
            <div className="space-y-2">
              {menu.map((m) => {
                const p = picks[m.id];
                if (!p) return null;
                return (
                  <div
                    key={m.id}
                    className={`rounded-3xl border-2 p-4 transition ${
                      p.checked ? "border-brand bg-brand-soft/60" : "border-transparent bg-white shadow-sm"
                    }`}
                  >
                    <label className="flex items-center gap-3">
                      <input
                        type="checkbox"
                        className="h-5 w-5 accent-brand"
                        checked={p.checked}
                        onChange={(e) => setPick(m.id, { checked: e.target.checked })}
                      />
                      <span className="flex-1 font-semibold">{m.name}</span>
                      <span className="text-sm text-ink/50">RM {Number(m.price).toFixed(2)}</span>
                    </label>
                    {p.checked && (
                      <div className="mt-3 grid grid-cols-2 gap-2">
                        <label className="text-xs font-semibold text-ink/60">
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
                        <label className="text-xs font-semibold text-ink/60">
                          Had (kosong = tiada)
                          <input
                            type="number"
                            min="1"
                            className={input + " mt-1"}
                            value={p.max}
                            onChange={(e) => setPick(m.id, { max: e.target.value })}
                          />
                        </label>
                        {allowRedeem && (
                          <label className="col-span-2 text-xs font-semibold text-amber-800">
                            🎁 Harga point (kosong = tak boleh tebus)
                            <input
                              type="number"
                              min="1"
                              placeholder="Contoh: 50"
                              className={input + " mt-1"}
                              value={p.points}
                              onChange={(e) => setPick(m.id, { points: e.target.value })}
                            />
                          </label>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <label className="flex items-center gap-3 rounded-3xl bg-white p-4 shadow-sm">
            <input
              type="checkbox"
              className="h-5 w-5 accent-brand"
              checked={openNow}
              onChange={(e) => setOpenNow(e.target.checked)}
            />
            <span className="text-sm">Buka terus selepas cipta (sesi lain akan ditutup)</span>
          </label>

          <Msg text={msg} />

          <button type="submit" disabled={busy} className={btnPrimary}>
            {busy ? "Sila tunggu..." : "Cipta sesi"}
          </button>
        </form>
      </section>
    </div>
  );
}
