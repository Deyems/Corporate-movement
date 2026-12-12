import { DISPLAY_TIME_ZONE, HealthResponse } from "@cc/shared";
import { api, ApiError } from "@/lib/api";

export const dynamic = "force-dynamic";

const appName = process.env.NEXT_PUBLIC_APP_NAME ?? "Corporate Commute";

async function loadHealth(): Promise<{ health?: HealthResponse; problem?: string }> {
  try {
    const health = await api("/v1/health", HealthResponse, { cache: "no-store", okStatuses: [503] });
    return { health };
  } catch (error) {
    return { problem: error instanceof ApiError ? `${error.code} (ref ${error.requestId ?? "n/a"})` : "API unreachable" };
  }
}

export default async function HomePage() {
  const { health, problem } = await loadHealth();
  const ok = health?.status === "ok";
  const checkedAt = new Intl.DateTimeFormat("en-NG", {
    timeZone: DISPLAY_TIME_ZONE,
    timeStyle: "medium",
  }).format(health?.time ?? Date.now());

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col px-5 py-10">
      <header className="flex items-center gap-2">
        <span aria-hidden className="grid size-9 place-items-center rounded-xl bg-brand-600 font-semibold text-white">
          CC
        </span>
        <span className="text-lg font-semibold">{appName}</span>
      </header>

      <section className="mt-14 flex-1">
        <h1 className="text-3xl font-semibold leading-tight tracking-tight">
          A reliable seat to work, with a verified colleague at the wheel.
        </h1>
        <p className="mt-4 text-stone-600">
          Book one seat on a scheduled departure along your commute route. Fixed stops, an upfront fare and a clear
          refund policy, shown before you pay.
        </p>
        <button
          type="button"
          disabled
          className="mt-8 w-full rounded-xl bg-brand-600 px-4 py-3 font-medium text-white disabled:opacity-50"
        >
          Sign in with your phone (coming in Phase 2)
        </button>
        <p className="mt-3 text-center text-sm text-stone-500">Invitation-only pilot.</p>
      </section>

      <footer className="mt-10 rounded-xl border border-stone-200 bg-white p-4 text-sm">
        <div className="flex items-center justify-between">
          <span className="font-medium">System status</span>
          <span className={`flex items-center gap-1.5 ${ok ? "text-brand-700" : "text-amber-700"}`}>
            <span aria-hidden className={`size-2 rounded-full ${ok ? "bg-brand-600" : "bg-amber-500"}`} />
            {ok ? "All systems normal" : "Degraded"}
          </span>
        </div>
        <dl className="mt-3 grid grid-cols-2 gap-y-1 text-stone-600">
          <dt>API</dt>
          <dd className="text-right">{health ? "reachable" : (problem ?? "unknown")}</dd>
          <dt>Database</dt>
          <dd className="text-right">{health?.db ?? "unknown"}</dd>
          <dt>Build</dt>
          <dd className="text-right font-mono">{health?.sha.slice(0, 7) ?? "n/a"}</dd>
          <dt>Checked</dt>
          <dd className="text-right">{checkedAt} WAT</dd>
        </dl>
      </footer>
    </main>
  );
}
