"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";
import AuthShell, { AuthLabel, AuthMsg, authButton, authInput } from "../AuthShell";

export default function TukarPage() {
  const router = useRouter();
  const [state, setState] = useState<"checking" | "ready" | "invalid">("checking");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Link dalam email membawa sesi sementara; Supabase memprosesnya secara automatik
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) setState("ready");
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setState("ready");
    });
    const t = setTimeout(() => {
      setState((s) => (s === "checking" ? "invalid" : s));
    }, 4000);
    return () => {
      sub.subscription.unsubscribe();
      clearTimeout(t);
    };
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setMsg("");
    if (password.length < 8) return setMsg("Kata laluan mesti sekurang-kurangnya 8 aksara.");
    if (password !== confirm) return setMsg("Kata laluan tidak sama.");

    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return setMsg("Gagal tukar kata laluan: " + error.message);

    setMsg("✅ Kata laluan ditukar. Membawa anda ke menu...");
    setTimeout(() => router.replace("/"), 1200);
  }

  if (state === "checking") {
    return (
      <AuthShell title="Sila tunggu...">
        <div className="grid place-items-center py-6">
          <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand/20 border-t-brand" />
        </div>
      </AuthShell>
    );
  }

  if (state === "invalid") {
    return (
      <AuthShell
        title="Link tidak sah"
        sub="Link ini sudah digunakan atau tamat tempoh. Sila minta link baru."
      >
        <Link href="/lupa-kata-laluan" className={`${authButton} block text-center`}>
          Minta link baru
        </Link>
      </AuthShell>
    );
  }

  return (
    <AuthShell title="Tetapkan kata laluan baru">
      <form onSubmit={save} className="space-y-4">
        <label className="block">
          <AuthLabel>Kata laluan baru (min. 8 aksara)</AuthLabel>
          <input
            className={authInput}
            type="password"
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>
        <label className="block">
          <AuthLabel>Ulang kata laluan baru</AuthLabel>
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
          {busy ? "Sila tunggu..." : "Simpan kata laluan"}
        </button>
      </form>
    </AuthShell>
  );
}
