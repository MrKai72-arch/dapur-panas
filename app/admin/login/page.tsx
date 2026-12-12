"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

const input =
  "w-full rounded-lg border bg-transparent p-3 text-base outline-none focus:border-green-500";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError("Email atau kata laluan salah.");
      setLoading(false);
      return;
    }
    router.replace("/admin");
  }

  return (
    <main className="mx-auto max-w-md p-4">
      <h1 className="mb-1 text-2xl font-bold">Dapur Panas</h1>
      <p className="mb-6 text-gray-400">Log masuk admin</p>

      <form onSubmit={login} className="space-y-3">
        <input
          className={input}
          type="email"
          placeholder="Email"
          autoComplete="username"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        <input
          className={input}
          type="password"
          placeholder="Kata laluan"
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        {error && <p className="text-red-500">{error}</p>}
        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-green-600 px-6 py-3 font-semibold text-white disabled:opacity-40"
        >
          {loading ? "Sila tunggu..." : "Log masuk"}
        </button>
      </form>
    </main>
  );
}