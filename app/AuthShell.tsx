// Rangka bersama untuk halaman Log masuk, Daftar, Lupa & Tukar kata laluan

export const authInput =
  "w-full rounded-2xl border border-ink/10 bg-white px-4 py-3.5 text-base outline-none transition placeholder:text-ink/35 focus:border-brand focus:ring-4 focus:ring-brand/15";

export const authButton =
  "w-full rounded-full bg-brand px-6 py-4 font-semibold text-white shadow-md shadow-brand/30 transition active:scale-[0.98] disabled:opacity-40";

export function AuthLabel({ children }: { children: React.ReactNode }) {
  return <span className="mb-1.5 block text-sm font-semibold text-ink/70">{children}</span>;
}

export function AuthMsg({ text }: { text: string }) {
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

export default function AuthShell({
  title,
  sub,
  children,
  footer,
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 pt-10 pb-10">
      <div className="mb-8 flex flex-col items-center text-center">
        <div className="grid h-16 w-16 place-items-center rounded-full bg-brand text-3xl shadow-lg shadow-brand/30">
          🍳
        </div>
        <p className="mt-3 font-display text-2xl font-bold">Dapur Panas</p>
        <p className="text-sm text-ink/50">Sarapan rumah, order online</p>
      </div>

      <section className="rounded-[2rem] bg-white p-6 shadow-sm">
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        {sub && <p className="mt-1 text-sm text-ink/60">{sub}</p>}
        <div className="mt-5">{children}</div>
      </section>

      {footer && <div className="mt-6 text-center text-sm text-ink/60">{footer}</div>}
    </main>
  );
}
