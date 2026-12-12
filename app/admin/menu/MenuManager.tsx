"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { PageTitle, Label, Pill, Msg, input, card, btnPrimary, btnGhost } from "../ui";

type Item = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  image_url: string | null;
  is_active: boolean;
};

type Form = {
  id: string; // kosong = menu baru
  name: string;
  description: string;
  price: string;
  image_url: string;
};

const emptyForm: Form = { id: "", name: "", description: "", price: "", image_url: "" };

export default function MenuManager() {
  const [items, setItems] = useState<Item[]>([]);
  const [form, setForm] = useState<Form>(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase.from("menu_items").select("*").order("name");
    if (error) {
      setMsg("Gagal memuatkan: " + error.message);
      return;
    }
    setItems((data ?? []) as Item[]);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  function reset() {
    setForm(emptyForm);
    setFile(null);
    setFileKey((k) => k + 1);
  }

  function startEdit(it: Item) {
    setMsg("");
    setFile(null);
    setFileKey((k) => k + 1);
    setForm({
      id: it.id,
      name: it.name,
      description: it.description ?? "",
      price: String(it.price),
      image_url: it.image_url ?? "",
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");

    const price = Number(form.price);
    if (!form.name.trim()) return setMsg("Sila isi nama menu.");
    if (form.price === "" || isNaN(price) || price < 0) return setMsg("Harga tidak sah.");
    if (file && file.size > 5 * 1024 * 1024)
      return setMsg("Gambar terlalu besar (maksimum 5 MB). Pilih gambar yang lebih kecil.");

    setBusy(true);
    let imageUrl: string | null = form.image_url || null;

    if (file) {
      const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
      const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage
        .from("menu-images")
        .upload(path, file, { contentType: file.type });
      if (error) {
        setBusy(false);
        return setMsg("Gagal muat naik gambar: " + error.message);
      }
      imageUrl = supabase.storage.from("menu-images").getPublicUrl(path).data.publicUrl;
    }

    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      price,
      image_url: imageUrl,
    };

    const { error } = form.id
      ? await supabase.from("menu_items").update(payload).eq("id", form.id)
      : await supabase.from("menu_items").insert(payload);

    setBusy(false);
    if (error) return setMsg("Gagal simpan: " + error.message);

    setMsg(form.id ? "✅ Menu dikemas kini." : "✅ Menu ditambah.");
    reset();
    load();
  }

  async function toggleActive(it: Item) {
    const { error } = await supabase
      .from("menu_items")
      .update({ is_active: !it.is_active })
      .eq("id", it.id);
    if (error) return setMsg("Gagal kemas kini: " + error.message);
    load();
  }

  const preview = file ? URL.createObjectURL(file) : form.image_url;

  return (
    <div className="space-y-8">
      <section className="space-y-4">
        <PageTitle
          title={form.id ? "Edit menu" : "Tambah menu baru"}
          sub={form.id ? `Sedang edit: ${form.name}` : undefined}
        />
        <form onSubmit={save} className="space-y-4">
          <div className={`${card} space-y-4`}>
            <label className="flex cursor-pointer items-center gap-4">
              {preview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={preview}
                  alt="Gambar menu"
                  className="h-24 w-24 shrink-0 rounded-full object-cover shadow-md"
                />
              ) : (
                <div className="grid h-24 w-24 shrink-0 place-items-center rounded-full border-2 border-dashed border-brand/40 bg-brand-soft/50 text-3xl">
                  📷
                </div>
              )}
              <div>
                <p className="font-semibold text-brand-dark">
                  {preview ? "Tukar gambar" : "Pilih gambar"}
                </p>
                <p className="text-xs text-ink/50">Pilihan · PNG/JPG, maks 5 MB</p>
              </div>
              <input
                key={fileKey}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                className="hidden"
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
              />
            </label>

            <label className="block">
              <Label>Nama menu</Label>
              <input
                className={input}
                placeholder="Contoh: Nasi Lemak Ayam"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
              />
            </label>
            <label className="block">
              <Label>Penerangan (pilihan)</Label>
              <textarea
                className={input}
                rows={2}
                placeholder="Contoh: dengan sambal, telur & timun"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
              />
            </label>
            <label className="block">
              <Label>Harga (RM)</Label>
              <input
                type="number"
                step="0.5"
                min="0"
                className={input}
                value={form.price}
                onChange={(e) => setForm({ ...form, price: e.target.value })}
              />
            </label>
          </div>

          <Msg text={msg} />

          <button type="submit" disabled={busy} className={btnPrimary}>
            {busy ? "Sila tunggu..." : form.id ? "Simpan perubahan" : "Tambah menu"}
          </button>
          {form.id && (
            <button type="button" onClick={reset} className={btnGhost}>
              Batal edit
            </button>
          )}
        </form>
      </section>

      <section className="space-y-4">
        <PageTitle title="Semua menu" sub={`${items.length} menu`} />
        {items.length === 0 && (
          <p className="rounded-3xl bg-white p-6 text-center text-ink/50 shadow-sm">Belum ada menu.</p>
        )}
        <ul className="space-y-3">
          {items.map((it) => (
            <li
              key={it.id}
              className={`flex items-center gap-3 rounded-3xl bg-white p-3 shadow-sm ${
                it.is_active ? "" : "opacity-60"
              }`}
            >
              {it.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={it.image_url}
                  alt={it.name}
                  className={`h-16 w-16 shrink-0 rounded-full object-cover ${it.is_active ? "" : "grayscale"}`}
                />
              ) : (
                <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-brand-soft text-2xl">
                  🍽️
                </div>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{it.name}</p>
                <p className="text-sm font-bold text-brand-dark">RM {Number(it.price).toFixed(2)}</p>
                {it.description && <p className="truncate text-xs text-ink/50">{it.description}</p>}
                {!it.is_active && (
                  <span className="mt-1 inline-block">
                    <Pill tone="gray">Disorok</Pill>
                  </span>
                )}
              </div>
              <div className="flex shrink-0 flex-col gap-1.5">
                <button
                  onClick={() => startEdit(it)}
                  className="rounded-full bg-brand-soft px-4 py-1.5 text-xs font-semibold text-brand-dark"
                >
                  Edit
                </button>
                <button
                  onClick={() => toggleActive(it)}
                  className="rounded-full border border-ink/10 px-4 py-1.5 text-xs font-semibold text-ink/60"
                >
                  {it.is_active ? "Sorok" : "Tunjuk"}
                </button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}