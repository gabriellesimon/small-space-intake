"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { isAdmin, passwordMatches, startSession, endSession } from "@/lib/auth";

const STATUSES = ["new", "contacted", "booked", "closed"];

export async function login(_prev: { error?: string }, data: FormData): Promise<{ error?: string }> {
  const password = String(data.get("password") ?? "");
  if (!passwordMatches(password)) {
    await new Promise((r) => setTimeout(r, 800)); // slows down guessing
    return { error: "Wrong password." };
  }
  await startSession();
  redirect("/admin");
}

export async function logout() {
  await endSession();
  redirect("/admin/login");
}

// Server actions are public endpoints, so every one checks the session itself.
export async function updateStatus(id: string, data: FormData) {
  if (!(await isAdmin())) throw new Error("Not authorized");
  const status = String(data.get("status"));
  if (!STATUSES.includes(status)) throw new Error("Invalid status");
  await supabaseAdmin.from("inquiries").update({ status }).eq("id", id);
  revalidatePath("/admin");
}
