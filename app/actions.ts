"use server";

import { after } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { summarizeInquiry } from "@/lib/summarize";
import { sendInquiryEmails } from "@/lib/email";
import { verifyTurnstile, grantHumanPass, hasHumanPass, clearHumanPass } from "@/lib/human";

export type FormState = { ok: boolean; error?: string };

const MAX_PHOTOS = 5;
const MAX_DESCRIPTION = 5000;
const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};
const PATH_PATTERN = /^[0-9a-f-]{36}\.(jpg|png|webp|heic)$/;

const field = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim() || null;

// Step 0: confirm the Turnstile check with Cloudflare, then issue a short-lived pass.
export async function verifyHuman(token: string): Promise<boolean> {
  if (typeof token !== "string" || !token) return false;
  const ok = await verifyTurnstile(token);
  if (ok) await grantHumanPass();
  return ok;
}

// Step 1: one-time upload links, only for verified visitors.
export async function createUploadUrls(
  types: string[]
): Promise<{ path: string; token: string }[]> {
  if (!(await hasHumanPass())) throw new Error("Not verified");
  if (types.length > MAX_PHOTOS) throw new Error("Too many photos");

  return Promise.all(
    types.map(async (type) => {
      const ext = ALLOWED_TYPES[type];
      if (!ext) throw new Error("Unsupported file type");

      const path = `${crypto.randomUUID()}.${ext}`;
      const { data, error } = await supabaseAdmin.storage
        .from("inquiry-photos")
        .createSignedUploadUrl(path);

      if (error || !data) throw new Error("Could not prepare upload");
      return { path: data.path, token: data.token };
    })
  );
}

// Step 2: save the inquiry, then brief + emails in the background.
export async function submitInquiry(
  _prev: FormState,
  data: FormData
): Promise<FormState> {
  if (!(await hasHumanPass())) {
    return { ok: false, error: "Please refresh the page and try again." };
  }

  const name = field(data, "name");
  const email = field(data, "email");
  const description = field(data, "description")?.slice(0, MAX_DESCRIPTION) ?? null;

  if (!name || !email || !description) {
    return { ok: false, error: "Please add your name, email and a short description." };
  }

  // Never trust what the browser sends: keep only valid-looking paths.
  let photo_paths: string[] = [];
  try {
    const raw = JSON.parse(String(data.get("photo_paths") ?? "[]"));
    if (Array.isArray(raw)) {
      photo_paths = raw
        .filter((p): p is string => typeof p === "string" && PATH_PATTERN.test(p))
        .slice(0, MAX_PHOTOS);
    }
  } catch {
    // ignore malformed input, save without photos
  }

  const { data: row, error } = await supabaseAdmin
    .from("inquiries")
    .insert({
      name,
      email,
      description,
      phone: field(data, "phone"),
      city: field(data, "city"),
      space_type: field(data, "space_type"),
      budget_range: field(data, "budget_range"),
      photo_paths,
    })
    .select("id")
    .single();

  if (error || !row) {
    console.error("Insert failed:", error);
    return { ok: false, error: "Something went wrong. Please try again." };
  }

  // One pass, one inquiry.
  await clearHumanPass();

  // Runs after the response is sent, so the client never waits.
  // Brief first, so your notification email can include its headline.
  after(async () => {
    try {
      await summarizeInquiry(row.id);
    } catch (err) {
      console.error("Summary failed for", row.id, err);
    }
    try {
      await sendInquiryEmails(row.id);
    } catch (err) {
      console.error("Emails failed for", row.id, err);
    }
  });

  return { ok: true };
}
