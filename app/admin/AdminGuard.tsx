"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export default function AdminGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<"loading" | "ok" | "denied">("loading");

  useEffect(() => {
    async function check() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/admin/login");
        return;
      }

      // Hanya akaun dalam table "admins" dibenarkan
      const { data } = await supabase
        .from("admins")
        .select("user_id")
        .eq("user_id", session.user.id)
        .maybeSingle();

      setState(data ? "ok" : "denied");
    }
    check();
  }, [router]);

  async function logout() {
    await supabase.auth.signOut();
    router.replace("/admin/login");
  }

  if (state === "loading") {
    return <p className="p-4 text-gray-400">Memuatkan...</p>;
  }

  if (state === "denied") {
    return (
      <main className="mx-auto max-w-md p-4">
        <p className="text-red-500">Akaun ini tiada akses admin.</p>
        <button onClick={logout} className="mt-4 rounded-xl border px-4 py-2">
          Log keluar
        </button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-md p-4">
      <div className="mb-4 flex items-center justify-between gap-3">
      <h1 className="text-lg font-bold">Dapur Panas · Admin</h1>
        <button onClick={logout} className="rounded-lg border px-3 py-1 text-sm">
          Log keluar
        </button>
      </div>
      {children}
    </main>
  );
}