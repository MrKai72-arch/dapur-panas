"use server";

import { supabase } from "@/lib/supabase";

export type PlaceOrderInput = {
  sessionId: string;
  name: string;
  phone: string;
  fulfillment: "pickup" | "delivery";
  address: string;
  payment: "duitnow" | "cash";
  notes: string;
  items: { session_item_id: string; qty: number }[];
};

export async function placeOrder(input: PlaceOrderInput) {
  const { data, error } = await supabase.rpc("place_order", {
    p_session_id: input.sessionId,
    p_name: input.name,
    p_phone: input.phone,
    p_address: input.address || null,
    p_fulfillment: input.fulfillment,
    p_payment_method: input.payment,
    p_notes: input.notes || null,
    p_items: input.items,
  });

  if (error) {
    return { ok: false as const, message: error.message };
  }
  const row = Array.isArray(data) ? data[0] : data;
  return {
    ok: true as const,
    orderId: row.order_id as string,
    orderNo: row.order_no as string,
    total: Number(row.total),
  };
}