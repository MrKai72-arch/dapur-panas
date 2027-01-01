"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { PageTitle, Label, Msg, input, btnPrimary } from "../ui";

type Customer = {
  user_id: string;
  full_name: string;
  phone: string;
  email: string;
  points: number;
  order_count: number;
  joined_at: string;
};

function waNumber(phone: string) {
  return phone.startsWith("0") ? "6" + phone : phone;
}

export default function CustomerList() {
  const [rows, setRows] = useState<Customer[] | null>(null);
  const [search, setSearch] = useState("");
  const [msg, setMsg] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [delta, setDelta] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc("admin_list_customers");
    if (error) {
      setMsg("Gagal memuatkan: " + error.message);
      return;
    }
    setRows((data ?? []) as Customer[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function startEdit(id: string) {
    setEditing(editing === id ? null : id);
    setDelta("");
    setNote("");
    setMsg("");
  }

  async function adjust(c: Customer) {
    setMsg("");
    const n = Number(delta);
    if (!Number.isInteger(n) || n === 0)
      return setMsg("Jumlah point mesti nombor bulat, contoh 20 atau -20.");
    if (!note.trim()) return setMsg("Sila isi sebab pelarasan.");
    if (c.points + n < 0)
      return setMsg(`Baki ${c.full_name || "pelanggan"} akan jadi negatif.`);

    setBusy(true);
    const { error } = await supabase.rpc("admin_adjust_points", {
      p_user: c.user_id,
      p_delta: n,
      p_note: note.trim(),
    });
    setBusy(false);
    if (error) return setMsg("Gagal laras point: " + error.message);

    setMsg(`✅ Point ${c.full_name || "pelanggan"} dikemas kini (${n > 0 ? "+" : ""}${n}).`);
    setEditing(null);
    load();
  }

  const q = search.trim().toLowerCase();
  const shown = (rows ?? []).filter(
    (c) =>
      !q ||
      c.full_name.toLowerCase().includes(q) ||
      c.phone.includes(q) ||
      c.email.toLowerCase().includes(q)
  );
  const totalPoints = (rows ?? []).reduce((a, c) => a + c.points, 0);

  return (
    <div className="space-y-5">
      <PageTitle title="Pelanggan & point" sub="1 point untuk setiap RM1 makanan yang dibayar" />

      {rows && (
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-3xl bg-white p-4 shadow-sm">
            <p className="text-3xl font-bold">{rows.length}</p>
            <p className="text-sm text-ink/50">Pelanggan berdaftar</p>
          </div>
          <div className="rounded-3xl bg-amber-50 p-4 shadow-sm">
            <p className="text-3xl font-bold text-amber-800">{totalPoints}</p>
            <p className="text-sm text-amber-800/70">Jumlah point beredar</p>
          </div>
        </div>
      )}

      <input
        className={input}
        placeholder="🔍 Cari nama, telefon atau email"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <Msg text={msg} />

      {rows === null && !msg && <p className="text-center text-sm text-ink/50">Memuatkan...</p>}
      {rows && shown.length === 0 && (
        <p className="rounded-3xl bg-white p-6 text-center text-ink/50 shadow-sm">
          {rows.length === 0 ? "Belum ada pelanggan berdaftar." : "Tiada padanan."}
        </p>
      )}

      <ul className="space-y-3">
        {shown.map((c) => (
          <li key={c.user_id} className="rounded-3xl bg-white p-4 shadow-sm">
            <div className="flex items-center gap-3">
              <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand-soft font-bold text-brand-dark">
                {(c.full_name.trim().charAt(0) || "?").toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{c.full_name || "(tiada nama)"}</p>
                <p className="truncate text-xs text-ink/50">{c.email}</p>
              </div>
              <div className="shrink-0 text-right">
                <p className="text-xl font-bold text-amber-700">{c.points}</p>
                <p className="text-xs text-ink/50">point</p>
              </div>
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-cream px-2.5 py-1 text-ink/60">
                🧾 {c.order_count} order
              </span>
              {c.phone && (
                <a
                  href={`https://wa.me/${waNumber(c.phone)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-full bg-green-50 px-2.5 py-1 text-green-700"
                >
                  💬 {c.phone}
                </a>
              )}
              <button
                onClick={() => startEdit(c.user_id)}
                className="ml-auto rounded-full bg-amber-100 px-3 py-1.5 text-amber-800"
              >
                {editing === c.user_id ? "Batal" : "⭐ Laras point"}
              </button>
            </div>

            {editing === c.user_id && (
              <div className="mt-3 space-y-3 rounded-2xl bg-amber-50 p-3">
                <label className="block">
                  <Label>Tambah / tolak point</Label>
                  <input
                    className={input}
                    type="number"
                    placeholder="Contoh: 20 (tambah) atau -20 (tolak)"
                    value={delta}
                    onChange={(e) => setDelta(e.target.value)}
                  />
                </label>
                <label className="block">
                  <Label>Sebab</Label>
                  <input
                    className={input}
                    placeholder="Contoh: hadiah pelanggan setia"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                </label>
                <button onClick={() => adjust(c)} disabled={busy} className={btnPrimary}>
                  {busy ? "Sila tunggu..." : "Simpan pelarasan"}
                </button>
              </div>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
