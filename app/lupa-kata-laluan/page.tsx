"use client";

import { useState } from "react";
import Link from "next/link";
import { supabase } from "@/lib/supabase";
import AuthShell, { AuthLabel, AuthMsg, authButton, authInput } from "../AuthShell";

export default function LupaPage() {
  const [email, setEmail] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    if (!email.trim()) return setMsg("Sila isi email.");

    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/tukar-kata-laluan`,
    });
    setBusy(false);

    if (error && error.message.toLowerCase().includes("rate limit")) {
      return setMsg("Terlalu banyak cubaan. Sila cuba lagi sebentar lagi.");
    }
    // Mesej sama sama ada email wujud atau tidak (untuk privasi)
    setMsg(
      "✅ Kalau email ini berdaftar, link untuk tukar kata laluan telah dihantar. Semak inbox (dan folder Spam)."
    );
  }

  return (
    <AuthShell
      title="Lupa kata laluan"
      sub="Masukkan email akaun anda. Kami akan hantar link untuk tetapkan kata laluan baru."
      footer={
        <Link href="/masuk" className="font-semibold text-brand-dark">
          ← Kembali ke log masuk
        </Link>
      }
    >
      <form onSubmit={send} className="space-y-4">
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

        <AuthMsg text={msg} />

        <button type="submit" disabled={busy} className={authButton}>
          {busy ? "Sila tunggu..." : "Hantar link"}
        </button>
      </form>
    </AuthShell>
  );
}
