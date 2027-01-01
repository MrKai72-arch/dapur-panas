"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AuthShell, { AuthLabel, AuthMsg, authButton, authInput } from "../AuthShell";

export default function DaftarPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  async function register(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");

    const cleanPhone = phone.replace(/\D/g, "");
    if (!name.trim()) return setMsg("Sila isi nama.");
    if (!/^6?01\d{8,9}$/.test(cleanPhone))
      return setMsg("Nombor telefon tidak sah. Contoh: 0123456789");
    if (!email.trim()) return setMsg("Sila isi email.");
    if (password.length < 8) return setMsg("Kata laluan mesti sekurang-kurangnya 8 aksara.");
    if (password !== confirm) return setMsg("Kata laluan tidak sama.");

    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: {
        data: { full_name: name.trim(), phone: cleanPhone },
        emailRedirectTo: `${window.location.origin}/masuk?sah=1`,
      },
    });
    setBusy(false);

    if (error) {
      if (error.message.toLowerCase().includes("already registered")) {
        return setMsg("Email ini sudah didaftarkan. Sila log masuk.");
      }
      if (error.message.toLowerCase().includes("rate limit")) {
        return setMsg("Terlalu banyak cubaan. Sila cuba lagi sebentar lagi.");
      }
      return setMsg("Gagal daftar: " + error.message);
    }

    // Supabase tidak beritahu terus kalau email sudah wujud (untuk privasi)
    if (data.user && data.user.identities && data.user.identities.length === 0) {
      return setMsg("Email ini sudah didaftarkan. Sila log masuk atau guna Lupa kata laluan.");
    }

    // Kalau pengesahan email dimatikan, terus masuk
    if (data.session) {
      router.replace("/");
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <AuthShell title="Semak email anda 📩">
        <div className="space-y-4 text-sm text-ink/70">
          <p>
            Kami telah hantar link pengesahan ke <b className="text-ink">{email.trim()}</b>.
          </p>
          <ol className="list-decimal space-y-1 pl-5">
            <li>Buka email daripada <b>Dapur Panas</b>.</li>
            <li>Tekan link pengesahan dalam email tersebut.</li>
            <li>Kemudian log masuk dan mula order!</li>
          </ol>
          <p className="rounded-2xl bg-amber-50 p-3 text-amber-900">
            Tak jumpa? Semak folder <b>Spam</b> atau <b>Promotions</b>.
          </p>
          <Link href="/masuk" className={`${authButton} block text-center`}>
            Ke halaman log masuk
          </Link>
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Daftar akaun"
      sub="Sekali daftar sahaja. Nama & telefon akan diisi automatik setiap kali order."
      footer={
        <>
          Sudah ada akaun?{" "}
          <Link href="/masuk" className="font-semibold text-brand-dark">
            Log masuk
          </Link>
        </>
      }
    >
      <form onSubmit={register} className="space-y-4">
        <label className="block">
          <AuthLabel>Nama</AuthLabel>
          <input
            className={authInput}
            autoComplete="name"
            placeholder="Contoh: Kak Siti"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="block">
          <AuthLabel>No. telefon (WhatsApp)</AuthLabel>
          <input
            className={authInput}
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="0123456789"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
        </label>
        <label className="block">
          <AuthLabel>Email</AuthLabel>
          <input
            className={authInput}
            type="email"
            autoComplete="email"
            placeholder="nama@gmail.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
        </label>
        <label className="block">
          <AuthLabel>Kata laluan (min. 8 aksara)</AuthLabel>
          <input
            className={authInput}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label className="block">
          <AuthLabel>Ulang kata laluan</AuthLabel>
          <input
            className={authInput}
            type="password"
            autoComplete="new-password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </label>

        <AuthMsg text={msg} />

        <button type="submit" disabled={busy} className={authButton}>
          {busy ? "Sila tunggu..." : "Daftar"}
        </button>
      </form>
    </AuthShell>
  );
}
