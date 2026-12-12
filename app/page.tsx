import { Suspense } from "react";
import { supabase } from "@/lib/supabase";
import OrderForm from "./OrderForm";

async function Menu() {
  const { data, error } = await supabase.rpc("get_open_menu");

  if (error) {
    return <p className="text-red-600">Ralat: {error.message}</p>;
  }
  if (!data || data.length === 0) {
    return <p>Tiada order dibuka buat masa ini. Nantikan open order seterusnya!</p>;
  }
  return <OrderForm items={data} />;
}

export default function Home() {
  return (
    <main className="mx-auto max-w-md p-4">
      <h1 className="mb-1 text-2xl font-bold">Dapur Panas</h1>
      <Suspense fallback={<p className="text-gray-500">Memuatkan menu...</p>}>
        <Menu />
      </Suspense>
    </main>
  );
}