import { supabase } from "@/lib/supabase";

export default async function Home() {
  const { data, error } = await supabase.rpc("get_open_menu");
  return (
    <main className="p-8">
      <h1 className="text-2xl font-bold">Test sambungan Supabase</h1>
      <pre className="mt-4">{JSON.stringify({ data, error }, null, 2)}</pre>
    </main>
  );
}