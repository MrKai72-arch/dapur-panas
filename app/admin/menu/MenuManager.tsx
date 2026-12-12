"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";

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

const input =
  "w-full rounded-lg border bg-transparent p-3 text-base outline-none focus:border-green-500";

export default function MenuManager() {
  const [items, setItems] = useState<Item[]>([]);
  const [form, setForm] = useState<Form>(emptyForm);
  const [file, setFile] = useState<File | null>(null);
  const [fileKey, setFileKey] = useState(0);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const { data, error } = await supabase
      .from("menu_items")
      .select("*")
      .order("name");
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

  return (
    <div className="space-y-8 pb-10">
      <Link href="/admin" className="text-sm text-gray-400">
        ← Kembali
      </Link>

      <section>
        <h2 className="mb-3 text-lg font-semibold">
          {form.id ? "Edit menu" : "Tambah menu baru"}
        </h2>
        <form onSubmit={save} className="space-y-3">
          <input
            className={input}
            placeholder="Nama menu, contoh: Nasi Lemak Ayam"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          <textarea
            className={input}
            rows={2}
            placeholder="Penerangan ringkas (pilihan)"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
          />
          <label className="block text-sm text-gray-400">
            Harga (RM)
            <input
              type="number"
              step="0.5"
              min="0"
              className={input + " mt-1"}
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
            />
          </label>

          {form.image_url && !file && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={form.image_url}
              alt="Gambar semasa"
              className="h-28 w-28 rounded-lg object-cover"
            />
          )}

          <label className="block cursor-pointer rounded-xl border border-dashed p-4 text-center">
            {file
              ? `📎 ${file.name}`
              : form.image_url
              ? "Tukar gambar"
              : "📷 Pilih gambar (pilihan)"}
            <input
              key={fileKey}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
          </label>

          {msg && (
            <p className={msg.startsWith("✅") ? "text-green-500" : "text-red-500"}>{msg}</p>
          )}

          <div className="grid grid-cols-2 gap-2">
            <button
              type="submit"
              disabled={busy}
              className="col-span-2 rounded-xl bg-green-600 px-6 py-3 font-semibold text-white disabled:opacity-40"
            >
              {busy ? "Sila tunggu..." : form.id ? "Simpan perubahan" : "Tambah menu"}
            </button>
            {form.id && (
              <button
                type="button"
                onClick={reset}
                className="col-span-2 rounded-xl border px-6 py-3"
              >
                Batal edit
              </button>
            )}
          </div>
        </form>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Semua menu</h2>
        {items.length === 0 && <p className="text-gray-400">Belum ada menu.</p>}
        <ul className="space-y-3">
          {items.map((it) => (
            <li
              key={it.id}
              className={`flex gap-3 rounded-xl border p-3 ${it.is_active ? "" : "opacity-50"}`}
            >
              {it.image_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={it.image_url}
                  alt={it.name}
                  className="h-16 w-16 shrink-0 rounded-lg object-cover"
                />
              ) : (
                <div className="h-16 w-16 shrink-0 rounded-lg border border-dashed" />
              )}
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{it.name}</p>
                <p className="text-sm">RM {Number(it.price).toFixed(2)}</p>
                {it.description && (
                  <p className="truncate text-sm text-gray-500">{it.description}</p>
                )}
                {!it.is_active && <p className="text-xs text-orange-500">Disorok</p>}
              </div>
              <div className="flex shrink-0 flex-col gap-2">
                <button
                  onClick={() => startEdit(it)}
                  className="rounded-lg border px-3 py-1 text-sm"
                >
                  Edit
                </button>
                <button
                  onClick={() => toggleActive(it)}
                  className="rounded-lg border px-3 py-1 text-sm"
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