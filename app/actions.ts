"use server";

import { supabaseAdmin } from "@/lib/supabase-admin";

export type FormState = { ok: boolean; error?: string };

const field = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim() || null;

export async function submitInquiry(
  _prev: FormState,
  data: FormData
): Promise<FormState> {
  const name = field(data, "name");
  const email = field(data, "email");
  const description = field(data, "description");

  if (!name || !email || !description) {
    return { ok: false, error: "Please add your name, email and a short description." };
  }

  const { error } = await supabaseAdmin.from("inquiries").insert({
    name,
    email,
    description,
    phone: field(data, "phone"),
    city: field(data, "city"),
    space_type: field(data, "space_type"),
    budget_range: field(data, "budget_range"),
  });

  if (error) {
    console.error("Insert failed:", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }

  return { ok: true };
}
