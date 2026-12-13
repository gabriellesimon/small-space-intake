"use client";

import { useActionState } from "react";
import { submitInquiry, type FormState } from "./actions";

const initial: FormState = { ok: false };
const input = "w-full rounded-md border border-gray-300 px-3 py-2";

export default function Home() {
  const [state, formAction, pending] = useActionState(submitInquiry, initial);

  if (state.ok) {
    return (
      <main className="mx-auto max-w-xl p-6">
        <h1 className="text-2xl font-semibold">Thanks, got it</h1>
        <p className="mt-2 text-gray-600">I'll look at your space and get back to you soon.</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-xl p-6">
      <h1 className="mb-6 text-2xl font-semibold">Tell me about your space</h1>

      <form action={formAction} className="space-y-4">
        <input name="name" placeholder="Your name" required className={input} />
        <input name="email" type="email" placeholder="Email" required className={input} />
        <input name="phone" placeholder="Phone (optional)" className={input} />
        <input name="city" placeholder="City" className={input} />

        <select name="space_type" className={input} defaultValue="">
          <option value="" disabled>What space?</option>
          <option>Kids room</option>
          <option>Living room</option>
          <option>Bedroom</option>
          <option>Kitchen</option>
          <option>Whole apartment</option>
        </select>

        <select name="budget_range" className={input} defaultValue="">
          <option value="" disabled>Budget</option>
          <option>Under 5,000 ₪</option>
          <option>5,000–15,000 ₪</option>
          <option>15,000–40,000 ₪</option>
          <option>40,000 ₪+</option>
        </select>

        <textarea
          name="description"
          placeholder="What's not working in the space right now?"
          required
          rows={5}
          className={input}
        />

        {state.error && <p className="text-sm text-red-600">{state.error}</p>}

        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-black px-4 py-2 text-white disabled:opacity-50"
        >
          {pending ? "Sending…" : "Send"}
        </button>
      </form>
    </main>
  );
}
