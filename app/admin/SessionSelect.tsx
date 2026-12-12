"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export type SessionRow = {
  id: string;
  title: string;
  status: "open" | "closed";
  closes_at: string;
};

export function useSessions() {
  const [sessions, setSessions] = useState<SessionRow[]>([]);
  const [selected, setSelected] = useState("");
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    supabase
      .from("order_sessions")
      .select("id,title,status,closes_at")
      .order("created_at", { ascending: false })
      .limit(20)
      .then(({ data }) => {
        const rows = (data ?? []) as SessionRow[];
        setSessions(rows);
        const open = rows.find((r) => r.status === "open");
        setSelected((open ?? rows[0])?.id ?? "");
        setLoaded(true);
      });
  }, []);

  return { sessions, selected, setSelected, loaded };
}

export function SessionSelect({
  sessions,
  selected,
  onChange,
}: {
  sessions: SessionRow[];
  selected: string;
  onChange: (id: string) => void;
}) {
  return (
    <div className="relative">
      <select
        className="w-full appearance-none rounded-full border border-ink/10 bg-white py-3.5 pr-10 pl-5 text-base font-semibold shadow-sm outline-none focus:border-brand"
        value={selected}
        onChange={(e) => onChange(e.target.value)}
      >
        {sessions.map((s) => (
          <option key={s.id} value={s.id}>
            {s.title}
            {s.status === "open" ? " (dibuka)" : ""}
          </option>
        ))}
      </select>
      <span className="pointer-events-none absolute top-1/2 right-5 -translate-y-1/2 text-ink/40">▾</span>
    </div>
  );
}