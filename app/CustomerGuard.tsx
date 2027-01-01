"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { supabase } from "@/lib/supabase";

export type Profile = { id: string; full_name: string; phone: string };

const ProfileContext = createContext<Profile | null>(null);
const PointsContext = createContext<{ points: number; refreshPoints: () => void }>({
  points: 0,
  refreshPoints: () => {},
});

// Dapatkan profil customer yang sedang log masuk (nama & telefon)
export function useProfile() {
  return useContext(ProfileContext);
}

// Baki point customer, dan fungsi untuk muat semula selepas order
export function usePoints() {
  return useContext(PointsContext);
}

export default function CustomerGuard({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [points, setPoints] = useState(0);

  const refreshPoints = useCallback(() => {
    supabase.rpc("get_my_points").then(({ data }) => setPoints(Number(data ?? 0)));
  }, []);

  useEffect(() => {
    let active = true;

    async function check() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session) {
        router.replace("/masuk");
        return;
      }

      const { data } = await supabase
        .from("profiles")
        .select("id, full_name, phone")
        .eq("id", session.user.id)
        .maybeSingle();

      if (active) setProfile((data as Profile) ?? { id: session.user.id, full_name: "", phone: "" });
      refreshPoints();
    }
    check();

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") router.replace("/masuk");
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [router, refreshPoints]);

  async function logout() {
    await supabase.auth.signOut();
  }

  if (!profile) {
    return (
      <div className="grid min-h-[60dvh] place-items-center">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-brand/20 border-t-brand" />
      </div>
    );
  }

  const firstName = profile.full_name.trim().split(" ")[0];
  const onHistory = pathname === "/order-saya";

  return (
    <ProfileContext.Provider value={profile}>
      <PointsContext.Provider value={{ points, refreshPoints }}>
      <header className="mb-5 flex items-center justify-between gap-3">
        <Link href="/" className="flex min-w-0 items-center gap-3">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-brand text-xl shadow-md shadow-brand/30">
            🍳
          </div>
          <div className="min-w-0">
            <p className="font-display text-xl font-bold leading-none">Dapur Panas</p>
            <p className="mt-1 truncate text-xs text-ink/50">
              {firstName ? `Hai, ${firstName} 👋` : "Sarapan rumah, order online"}
            </p>
          </div>
        </Link>

        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={onHistory ? "/" : "/order-saya"}
            className="rounded-full bg-white px-4 py-2.5 text-sm font-semibold shadow-sm active:scale-95"
          >
            {onHistory ? "🍽️ Menu" : "🧾 Order saya"}
          </Link>
          <button
            onClick={logout}
            className="grid h-10 w-10 place-items-center rounded-full bg-white text-ink/60 shadow-sm active:scale-95"
            aria-label="Log keluar"
            title="Log keluar"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" />
            </svg>
          </button>
        </div>
      </header>

      <Link
        href="/order-saya"
        className="mb-5 flex items-center justify-between rounded-3xl bg-ink px-5 py-3.5 text-white shadow-md shadow-ink/20"
      >
        <span className="text-sm text-white/70">⭐ Point anda</span>
        <span className="text-lg font-bold">
          {points} <span className="text-sm font-medium text-white/60">point</span>
        </span>
      </Link>

      {children}
      </PointsContext.Provider>
    </ProfileContext.Provider>
  );
}
