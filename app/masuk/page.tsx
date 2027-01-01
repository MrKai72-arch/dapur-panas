"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AuthShell, { AuthLabel, AuthMsg, authButton, authInput } from "../AuthShell";

export default function MasukPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState("");
  const [notConfirmed, setNotConfirmed] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Datang dari link pengesahan email?
    if (window.location.search.includes("sah=1")) {
      setMsg("✅ Email anda telah disahkan. Sila log masuk.");
    }

    // Kalau sudah log masuk, terus ke menu
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/");
    });
    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === "SIGNED_IN" && session) router.replace("/");
    });
    return () => sub.subscription.unsubscribe();
  }, [router]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    setNotConfirmed(false);
    if (!email.trim() || !password) return setMsg("Sila isi email dan kata laluan.");

    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    setBusy(false);

    if (error) {
      if (error.message.toLowerCase().includes("not confirmed")) {
        setNotConfirmed(true);
        return setMsg(
          "Email belum disahkan. Semak inbox (termasuk folder Spam) dan tekan link pengesahan."
        );
      }
      if (error.message.toLowerCase().includes("invalid login")) {
        return setMsg("Email atau kata laluan salah.");
      }
      return setMsg("Gagal log masuk: " + error.message);
    }
    router.replace("/");
  }

  async function resend() {
    setBusy(true);
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: { emailRedirectTo: `${window.location.origin}/masuk?sah=1` },
    });
    setBusy(false);
    setMsg(
      error
        ? "Gagal hantar semula: " + error.message
        : "✅ Email pengesahan dihantar semula. Semak inbox anda."
    );
  }

  return (
    <AuthShell
      title="Log masuk"
      sub="Log masuk untuk order sarapan."
      footer={
        <>
          Belum ada akaun?{" "}
          <Link href="/daftar" className="font-semibold text-brand-dark">
            Daftar sekarang
          </Link>
        </>
      }
    >
      <form onSubmit={login} className="space-y-4">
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
          <AuthLabel>Kata laluan</AuthLabel>
          <input
            className={authInput}
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        <div className="text-right">
          <Link href="/lupa-kata-laluan" className="text-sm font-semibold text-brand-dark">
            Lupa kata laluan?
          </Link>
        </div>

        <AuthMsg text={msg} />
        {notConfirmed && (
          <button
            type="button"
            onClick={resend}
            disabled={busy}
            className="w-full rounded-full border border-ink/10 px-6 py-3 text-sm font-semibold text-ink/70"
          >
            Hantar semula email pengesahan
          </button>
        )}

        <button type="submit" disabled={busy} className={authButton}>
          {busy ? "Sila tunggu..." : "Log masuk"}
        </button>
      </form>
    </AuthShell>
  );
}
