// Gaya dan komponen kecil yang dikongsi oleh semua halaman admin

export const input =
  "w-full rounded-2xl border border-ink/10 bg-white px-4 py-3.5 text-base outline-none transition placeholder:text-ink/35 focus:border-brand focus:ring-4 focus:ring-brand/15";

export const card = "rounded-3xl bg-white p-5 shadow-sm";

export const btnPrimary =
  "w-full rounded-full bg-brand px-6 py-4 font-semibold text-white shadow-md shadow-brand/30 transition active:scale-[0.98] disabled:opacity-40";

export const btnGhost =
  "w-full rounded-full border border-ink/10 bg-white px-6 py-3.5 font-semibold text-ink/70 transition active:scale-[0.98]";

export function PageTitle({ title, sub }: { title: string; sub?: string }) {
  return (
    <div>
      <h2 className="font-display text-2xl font-bold">{title}</h2>
      {sub && <p className="mt-0.5 text-sm text-ink/50">{sub}</p>}
    </div>
  );
}

export function Label({ children }: { children: React.ReactNode }) {
  return <span className="mb-1.5 block text-sm font-semibold text-ink/70">{children}</span>;
}

const tones = {
  green: "bg-green-100 text-green-700",
  amber: "bg-amber-100 text-amber-700",
  blue: "bg-sky-100 text-sky-700",
  gray: "bg-ink/5 text-ink/50",
  red: "bg-red-100 text-red-600",
};

export function Pill({
  tone,
  children,
}: {
  tone: keyof typeof tones;
  children: React.ReactNode;
}) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-bold ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Msg({ text }: { text: string }) {
  if (!text) return null;
  const ok = text.startsWith("✅");
  return (
    <p
      className={`rounded-2xl p-4 text-sm font-medium ${
        ok ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"
      }`}
    >
      {text}
    </p>
  );
}