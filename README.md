# Small-space intake

A client intake app for a small-space interior design practice. Families describe the room that isn't working, upload photos, and pick a budget. An AI model turns each inquiry into a structured design brief, and the designer reviews everything in a private inbox.

**Live:** [intake.slowlyorganizing.com](https://intake.slowlyorganizing.com)

<!-- Add a screenshot, GIF or video link of the form and the inbox here -->

## What it does

1. **Step-by-step form, built for phones.** One question per screen, photo previews, about 3 minutes to complete. Most visitors arrive from an Instagram bio link.
2. **Secure photo uploads.** Photos go straight from the browser to private storage using one-time signed upload URLs.
3. **AI brief.** After submission, a background job sends the answers and photos to Claude and saves a structured brief: headline, main problems, priorities, what's visible in the photos, suggested scope, budget fit, and questions to ask on the first call.
4. **Emails.** The client gets a confirmation, and the designer gets a notification with the brief headline and a link to the inbox.
5. **Private inbox.** Password-protected admin page with every inquiry, its brief, photos, and a status (new, contacted, booked, closed).
6. **Privacy by default.** Photos are stored privately and only viewable through short-lived signed links. The form tells visitors exactly what their details are used for.

## How it's built

| Layer | Tool |
|---|---|
| App | Next.js 16 (App Router, Server Actions), TypeScript, Tailwind CSS |
| Database and file storage | Supabase (Postgres + Storage) |
| AI | Anthropic Claude API with forced tool use for structured output |
| Email | Resend, sending from a dedicated subdomain |
| Bot protection | Cloudflare Turnstile |
| Hosting and DNS | Vercel, Cloudflare |

```
Browser ──Turnstile check──▶ Server Action ──▶ signed "human pass" cookie
   │
   │──photos (signed upload URL)──▶ private Storage bucket
   │
   └──form──▶ Server Action ──insert──▶ Postgres
                    │
                    │ after() — runs once the response is sent
                    ├──▶ Claude: structured brief saved to the inquiry
                    └──▶ Resend: client confirmation + designer notification
```

## Decisions worth explaining

**The browser never talks to the database.** Row Level Security is on with no public policies, and every read and write goes through server code using a secret key that never reaches the client. The `server-only` package makes the build fail if that code is ever imported into a client component.

**Photos skip the server.** Serverless functions limit request size, so the server issues one-time signed upload URLs and the browser uploads directly to a private bucket. The server only stores file paths, and it validates them against a strict pattern before saving.

**AI and email run after the response.** Next.js `after()` sends the visitor to the thank-you screen immediately, then generates the brief and sends the emails. If the AI or email provider fails, the inquiry is already saved and the error is logged.

**Structured AI output.** The model is required to call a tool with a JSON schema, so every brief has the same shape and the inbox can render it reliably. The prompt treats visitor text as data, not as instructions.

**Small, auditable auth.** The inbox uses a password and an HMAC-signed, httpOnly session cookie with an expiry, compared in constant time. Every admin server action checks the session itself, since server actions are public endpoints.

**Bot protection without friction.** Cloudflare Turnstile is invisible for most visitors. The server confirms the token with Cloudflare and issues a signed, 15-minute "human pass" cookie. Both photo uploads and the submission require it, and it's cleared after one inquiry. This keeps bots from filling storage, running up AI costs, or using the form to send email to arbitrary addresses.

**Email reputation.** Transactional email sends from `mail.slowlyorganizing.com`, so deliverability problems never affect the main domain.

## Running it locally

```bash
npm install
cp .env.example .env.local   # then fill in the values
npm run dev
```

Database setup: run `supabase/schema.sql` in the Supabase SQL editor.

For local development, Cloudflare's Turnstile test keys work on localhost:
`NEXT_PUBLIC_TURNSTILE_SITE_KEY=1x00000000000000000000AA` and
`TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA`.

## What I'd add next

- Hebrew version with right-to-left layout
- Business settings (currency, room types, budgets) in one config file, so the app can be set up for another studio quickly
- Booking link in the confirmation email
- Inbox filters and search