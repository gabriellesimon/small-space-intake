"use client";

import { useActionState } from "react";
import { login } from "../actions";

export default function Login() {
  const [state, action, pending] = useActionState(login, {});

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <p className="mb-6 font-serif text-lg">slowly organizing</p>
      <h1 className="mb-8 font-serif text-5xl">Inbox</h1>
      <form action={action} className="space-y-3">
        <input
          name="password"
          type="password"
          placeholder="Password"
          autoComplete="current-password"
          required
          className="w-full rounded-md border border-line bg-white px-4 py-3 outline-none focus:border-mist"
        />
        {state.error && <p className="text-sm text-red-700">{state.error}</p>}
        <button
          disabled={pending}
          className="w-full rounded-md bg-ink px-6 py-3 text-sm text-oat disabled:opacity-40"
        >
          {pending ? "Checking…" : "Sign in"}
        </button>
      </form>
    </main>
  );
}
