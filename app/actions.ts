"use server";

import { sendInquiryEmails } from "@/lib/email";
import { after } from "next/server";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { summarizeInquiry } from "@/lib/summarize";

export type FormState = { ok: boolean; error?: string };

const MAX_PHOTOS = 5;
const ALLOWED_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/heic": "heic",
};
const PATH_PATTERN = /^[0-9a-f-]{36}\.(jpg|png|webp|heic)$/;

const field = (data: FormData, key: string) =>
  String(data.get(key) ?? "").trim() || null;

// Step 1: the browser asks for one-time upload links, one per photo.
export async function createUploadUrls(
  types: string[]
): Promise<{ path: string; token: string }[]> {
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

// Step 2: save the inquiry, then summarize it in the background.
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
