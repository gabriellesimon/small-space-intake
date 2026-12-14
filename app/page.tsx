"use client";

import { useActionState, useState, startTransition } from "react";
import { submitInquiry, createUploadUrls, verifyHuman, type FormState } from "./actions";
import { supabaseBrowser } from "@/lib/supabase-browser";
import { Turnstile } from "./turnstile";

const SPACES = ["Kids room", "Living room", "Bedroom", "Kitchen", "Entryway", "Whole apartment"];
const BUDGETS = ["Under 5,000 ₪", "5,000–15,000 ₪", "15,000–40,000 ₪", "40,000 ₪+", "Not sure yet"];
const ALLOWED = ["image/jpeg", "image/png", "image/webp", "image/heic"];
const MAX_PHOTOS = 5;
const MAX_SIZE = 10 * 1024 * 1024;
const TOTAL_STEPS = 5;
const initial: FormState = { ok: false };

type Photo = { file: File; url: string };

const input =
  "w-full rounded-md border border-line bg-white px-4 py-3 text-base outline-none transition focus:border-mist";
const primaryBtn =
  "rounded-md bg-ink px-6 py-3 text-sm text-oat transition hover:opacity-90 disabled:opacity-40";
const ghostBtn = "py-3 text-sm text-ink-soft underline-offset-4 hover:underline";

function Question({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="mb-8">
      <h1 className="font-serif text-4xl leading-tight">{title}</h1>
      {hint && <p className="mt-3 text-sm leading-relaxed text-ink-soft">{hint}</p>}
    </div>
  );
}

function Choices({
  options,
  value,
  onPick,
}: {
  options: string[];
  value: string;
  onPick: (v: string) => void;
}) {
  return (
    <div className="space-y-2">
      {options.map((opt) => (
        <button
          key={opt}
          type="button"
          onClick={() => onPick(opt)}
          className={`w-full rounded-md border px-4 py-3 text-left text-base transition ${
            value === opt ? "border-ink bg-white" : "border-line bg-white/60 hover:border-ink-soft"
          }`}
        >
          {opt}
        </button>
      ))}
    </div>
  );
}

export default function Home() {
  const [state, formAction, pending] = useActionState(submitInquiry, initial);
  const [step, setStep] = useState(0);
  const [spaceType, setSpaceType] = useState("");
  const [description, setDescription] = useState("");
  const [photos, setPhotos] = useState<Photo[]>([]);
  const [budget, setBudget] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);
  const [turnstileKey, setTurnstileKey] = useState(0);
  const [verified, setVerified] = useState(false);

  const next = () => {
    setError(null);
    setStep((s) => Math.min(s + 1, TOTAL_STEPS));
    window.scrollTo({ top: 0 });
  };
  const back = () => {
    setError(null);
    setStep((s) => Math.max(s - 1, 0));
  };
  const pickAndContinue = (setter: (v: string) => void) => (v: string) => {
    setter(v);
    setTimeout(next, 180);
  };

  function addPhotos(list: FileList | null) {
    if (!list) return;
    const incoming = Array.from(list);
    if (photos.length + incoming.length > MAX_PHOTOS) return setError("Up to 5 photos, please.");
    if (incoming.some((f) => !ALLOWED.includes(f.type))) return setError("Photos need to be JPG, PNG, WEBP or HEIC.");
    if (incoming.some((f) => f.size > MAX_SIZE)) return setError("Each photo needs to be under 10MB.");
    setError(null);
    setPhotos((prev) => [...prev, ...incoming.map((file) => ({ file, url: URL.createObjectURL(file) }))]);
  }

  function removePhoto(i: number) {
    URL.revokeObjectURL(photos[i].url);
    setPhotos((prev) => prev.filter((_, j) => j !== i));
  }

  async function submit() {
    if (!name.trim() || !/^\S+@\S+\.\S+$/.test(email)) {
      return setError("Add your name and a valid email so I can reply.");
    }
    setError(null);

    // Confirm the Turnstile check once per visit.
    if (!verified) {
      if (!turnstileToken) return setError("One second, just checking you're not a bot.");
      const ok = await verifyHuman(turnstileToken);
      if (!ok) {
        setTurnstileToken(null);
        setTurnstileKey((k) => k + 1);
        return setError("Couldn't confirm you're human. Please try again.");
      }
      setVerified(true);
    }

    const data = new FormData();
    data.set("name", name);
    data.set("email", email);
    data.set("phone", phone);
    data.set("city", city);
    data.set("space_type", spaceType);
    data.set("budget_range", budget);
    data.set("description", description);

    if (photos.length > 0) {
      try {
        setUploading(true);
        const targets = await createUploadUrls(photos.map((p) => p.file.type));
        await Promise.all(
          targets.map(async (t, i) => {
            const { error } = await supabaseBrowser.storage
              .from("inquiry-photos")
              .uploadToSignedUrl(t.path, t.token, photos[i].file);
            if (error) throw error;
          })
        );
        data.set("photo_paths", JSON.stringify(targets.map((t) => t.path)));
      } catch (err) {
        console.error(err);
        return setError("Photo upload failed. Try again, or go back and remove the photos.");
      } finally {
        setUploading(false);
      }
    }

    startTransition(() => formAction(data));
  }

  if (state.ok) {
    return (
      <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-10">
        <p className="mb-6 font-serif text-lg">slowly organizing</p>
        <h1 className="font-serif text-4xl leading-tight">Got it, thank you.</h1>
        <p className="mt-4 text-base leading-relaxed text-ink-soft">
          I&apos;ll go through everything and the photos, and get back to you at {email} within two days.
        </p>
      </main>
    );
  }

  const canContinue =
    (step === 1 && !!spaceType) ||
    (step === 2 && description.trim().length > 0) ||
    step === 3 ||
    (step === 4 && !!budget);
  const busy = pending || uploading;
  const shownError = error ?? state.error;

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-6 pb-10 pt-8">
      <header className="mb-6 flex items-center justify-between">
        <span className="font-serif text-lg">slowly organizing</span>
        {step > 0 && (
          <span className="text-xs text-ink-soft">
            {step} of {TOTAL_STEPS}
          </span>
        )}
      </header>

      {step > 0 && (
        <div className="mb-10 h-px w-full bg-line">
          <div
            className="h-px bg-ink transition-all duration-500"
            style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
          />
        </div>
      )}

      <section className="flex-1">
        {step === 0 && (
          <div className="flex h-full flex-col justify-center py-10">
            <h1 className="font-serif text-5xl leading-[1.05]">Tell me about your space</h1>
            <p className="mt-5 text-base leading-relaxed text-ink-soft">
              Small apartment, growing family, stuff with nowhere to go? Answer a few questions and
              send some photos. I&apos;ll read everything and come back to you with next steps.
            </p>
            <p className="mt-3 text-sm text-ink-soft">Takes about 3 minutes.</p>
            <button type="button" onClick={next} className={`${primaryBtn} mt-10 self-start`}>
              Let&apos;s start
            </button>
          </div>
        )}

        {step === 1 && (
          <>
            <Question title="Which space is bothering you most?" />
            <Choices options={SPACES} value={spaceType} onPick={pickAndContinue(setSpaceType)} />
          </>
        )}

        {step === 2 && (
          <>
            <Question
              title="What's not working right now?"
              hint="Be as specific as you like. Who uses the room, what piles up, what drives you crazy."
            />
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={7}
              maxLength={5000}
              placeholder="The toys take over the living room by 5pm and there's nowhere to put them back..."
              className={input}
            />
          </>
        )}

        {step === 3 && (
          <>
            <Question
              title="Show me the space"
              hint="A few phone photos from different corners is perfect. Mess included, honestly. Optional."
            />
            <label className="flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed border-ink-soft/40 bg-white px-4 py-10 text-center transition hover:border-ink">
              <span className="text-sm">Add photos</span>
              <span className="mt-1 text-xs text-ink-soft">Up to 5 · JPG, PNG or HEIC</span>
              <input
                type="file"
                multiple
                accept={ALLOWED.join(",")}
                className="sr-only"
                onChange={(e) => {
                  addPhotos(e.target.files);
                  e.target.value = "";
                }}
              />
            </label>
            {photos.length > 0 && (
              <div className="mt-4 grid grid-cols-3 gap-2">
                {photos.map((p, i) => (
                  <div key={p.url} className="relative aspect-square overflow-hidden rounded-md bg-oat-200">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.url}
                      alt={`Photo ${i + 1}`}
                      className="h-full w-full object-cover"
                      onError={(e) => (e.currentTarget.style.display = "none")}
                    />
                    <button
                      type="button"
                      onClick={() => removePhoto(i)}
                      aria-label={`Remove photo ${i + 1}`}
                      className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-ink/70 text-xs text-oat"
                    >
                      ×
                    </button>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {step === 4 && (
          <>
            <Question
              title="Roughly what budget do you have in mind?"
              hint="Furniture, storage and my time together. It just helps me suggest what's realistic."
            />
            <Choices options={BUDGETS} value={budget} onPick={pickAndContinue(setBudget)} />
          </>
        )}

        {step === 5 && (
          <>
            <Question title="Last thing, how do I reach you?" />
            <div className="space-y-3">
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" autoComplete="name" className={input} />
              <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" type="email" autoComplete="email" className={input} />
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)" type="tel" autoComplete="tel" className={input} />
              <input value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" autoComplete="address-level2" className={input} />
            </div>
            {!verified && <Turnstile key={turnstileKey} onToken={setTurnstileToken} />}
            <p className="mt-6 text-xs leading-relaxed text-ink-soft">
              Your details and photos are only used to reply to your inquiry. Ask me anytime and I&apos;ll delete them.
            </p>
          </>
        )}
      </section>

      {shownError && <p className="mt-6 text-sm text-red-700">{shownError}</p>}

      {step > 0 && (
        <nav className="mt-10 flex items-center justify-between">
          <button type="button" onClick={back} className={ghostBtn}>
            Back
          </button>
          {step < TOTAL_STEPS ? (
            <button type="button" onClick={next} disabled={!canContinue} className={primaryBtn}>
              Next
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={busy || (!verified && !turnstileToken)}
              className={primaryBtn}
            >
              {uploading ? "Uploading photos…" : pending ? "Sending…" : "Send"}
            </button>
          )}
        </nav>
      )}
    </main>
  );
}
