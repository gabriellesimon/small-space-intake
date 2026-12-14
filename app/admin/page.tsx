import { Suspense } from "react";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { logout, updateStatus } from "./actions";

type Brief = {
  headline: string;
  problems: string[];
  priorities: string[];
  photo_observations: string[];
  suggested_scope: string;
  budget_fit: string;
  questions_to_ask: string[];
};

type Inquiry = {
  id: string;
  created_at: string;
  name: string;
  email: string;
  phone: string | null;
  city: string | null;
  space_type: string | null;
  budget_range: string | null;
  description: string;
  photo_paths: string[];
  ai_summary: Brief | null;
  status: string;
};

const STATUSES = ["new", "contacted", "booked", "closed"];
const STATUS_STYLES: Record<string, string> = {
  new: "bg-mist/15 text-ink",
  contacted: "bg-oat-200 text-ink",
  booked: "bg-ink text-oat",
  closed: "bg-line text-ink-soft",
};

export default function AdminPage() {
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <header className="mb-10 flex items-end justify-between">
        <div>
          <p className="font-serif text-lg">slowly organizing</p>
          <h1 className="font-serif text-5xl">Inbox</h1>
        </div>
        <form action={logout}>
          <button className="text-sm text-ink-soft underline-offset-4 hover:underline">Sign out</button>
        </form>
      </header>
      <Suspense fallback={<p className="text-sm text-ink-soft">Loading inquiries…</p>}>
        <Inbox />
      </Suspense>
    </main>
  );
}

async function Inbox() {
  if (!(await isAdmin())) redirect("/admin/login");

  const { data, error } = await supabaseAdmin
    .from("inquiries")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    console.error("Inbox load failed:", error);
    return (
      <p className="text-sm text-red-700">
        Couldn&apos;t load inquiries: {error.code} {error.message}
      </p>
    );
  }if (error) return <p className="text-sm text-red-700">Couldn&apos;t load inquiries.</p>;
  const inquiries = (data ?? []) as Inquiry[];
  if (inquiries.length === 0) return <p className="text-ink-soft">No inquiries yet.</p>;

  // One request for all photo links, valid for an hour.
  const allPaths = inquiries.flatMap((i) => i.photo_paths);
  const urls = new Map<string, string>();
  if (allPaths.length > 0) {
    const { data: signed } = await supabaseAdmin.storage
      .from("inquiry-photos")
      .createSignedUrls(allPaths, 3600);
    for (const s of signed ?? []) if (s.path && s.signedUrl) urls.set(s.path, s.signedUrl);
  }

  return (
    <div className="space-y-6">
      {inquiries.map((i) => (
        <InquiryCard
          key={i.id}
          inquiry={i}
          photoUrls={i.photo_paths.map((p) => urls.get(p)).filter((u): u is string => !!u)}
        />
      ))}
    </div>
  );
}

function InquiryCard({ inquiry: i, photoUrls }: { inquiry: Inquiry; photoUrls: string[] }) {
  const b = i.ai_summary;
  const date = new Date(i.created_at).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Jerusalem",
  });

  return (
    <article className="rounded-lg border border-line bg-white p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-serif text-3xl leading-tight">{i.name}</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {[i.space_type, i.budget_range, i.city].filter(Boolean).join(" · ")}
          </p>
          <p className="mt-1 text-xs text-ink-soft">
            {date} ·{" "}
            <a href={`mailto:${i.email}`} className="underline-offset-4 hover:underline">
              {i.email}
            </a>
            {i.phone && ` · ${i.phone}`}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs ${STATUS_STYLES[i.status] ?? ""}`}>{i.status}</span>
      </div>

      {b ? (
        <div className="mt-5 rounded-md bg-oat p-5">
          <p className="font-serif text-xl leading-snug">{b.headline}</p>
          <p className="mt-2 text-xs text-ink-soft">
            Scope: {b.suggested_scope} · Budget: {b.budget_fit}
          </p>
          <BriefList title="Problems" items={b.problems} />
          <BriefList title="What they care about" items={b.priorities} />
          <BriefList title="From the photos" items={b.photo_observations} />
          <BriefList title="Ask on the call" items={b.questions_to_ask} />
        </div>
      ) : (
        <p className="mt-5 text-sm text-ink-soft">No brief yet.</p>
      )}

      <details className="mt-4">
        <summary className="cursor-pointer text-sm text-ink-soft">In their words</summary>
        <p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{i.description}</p>
      </details>

      {photoUrls.length > 0 && (
        <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-5">
          {photoUrls.map((url, n) => (
            <a
              key={url}
              href={url}
              target="_blank"
              rel="noreferrer"
              className="block aspect-square overflow-hidden rounded-md bg-oat-200"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={url} alt={`Photo ${n + 1} from ${i.name}`} className="h-full w-full object-cover" />
            </a>
          ))}
        </div>
      )}

      <form action={updateStatus.bind(null, i.id)} className="mt-5 flex items-center gap-2">
        <select
          name="status"
          defaultValue={i.status}
          className="rounded-md border border-line bg-white px-3 py-2 text-sm"
        >
          {STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <button className="rounded-md border border-ink px-4 py-2 text-sm transition hover:bg-ink hover:text-oat">
          Update
        </button>
      </form>
    </article>
  );
}

function BriefList({ title, items }: { title: string; items?: string[] }) {
  if (!items?.length) return null;
  return (
    <div className="mt-4">
      <p className="text-xs uppercase tracking-wide text-ink-soft">{title}</p>
      <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </div>
  );
}
