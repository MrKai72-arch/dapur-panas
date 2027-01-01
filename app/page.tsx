import { Suspense } from "react";
import { supabase } from "@/lib/supabase";
import OrderForm, { type MenuItem } from "./OrderForm";
import CustomerGuard from "./CustomerGuard";

function Empty({ icon, title, text }: { icon: string; title: string; text: string }) {
  return (
    <div className="mt-6 rounded-[2rem] bg-white p-8 text-center shadow-sm">
      <p className="text-5xl">{icon}</p>
      <h2 className="mt-3 font-display text-2xl font-bold">{title}</h2>
      <p className="mt-2 text-sm text-ink/60">{text}</p>
    </div>
  );
}

function MenuSkeleton() {
  return (
    <div className="animate-pulse space-y-3">
      <div className="h-40 rounded-[2rem] bg-brand/20" />
      {[0, 1, 2].map((i) => (
        <div key={i} className="flex items-center gap-4 rounded-3xl bg-white p-3">
          <div className="h-20 w-20 rounded-full bg-ink/5" />
          <div className="flex-1 space-y-2">
            <div className="h-4 w-2/3 rounded bg-ink/10" />
            <div className="h-3 w-1/3 rounded bg-ink/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

async function Menu() {
  const { data, error } = await supabase.rpc("get_open_menu");
  if (error)
    return (
      <Empty icon="😵" title="Alamak, ada masalah" text="Menu tak dapat dimuat. Cuba refresh sebentar lagi." />
    );
  if (!data || data.length === 0)
    return (
      <Empty
        icon="🍳"
        title="Tiada order dibuka"
        text="Mak belum buka order sekarang. Nantikan pengumuman dalam group WhatsApp ya!"
      />
    );
  return <OrderForm items={data as MenuItem[]} />;
}

export default function Home() {
  return (
    <main className="mx-auto min-h-dvh max-w-md px-4 pt-5">
      <CustomerGuard>
        <Suspense fallback={<MenuSkeleton />}>
          <Menu />
        </Suspense>
      </CustomerGuard>
    </main>
  );
}
