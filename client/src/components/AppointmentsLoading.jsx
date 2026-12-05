import { LoaderCircle } from 'lucide-react'

export default function AppointmentsLoading() {
  return <section className="mx-auto max-w-4xl rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6" role="status" aria-label="Loading appointments">
    <div className="mb-5 flex items-center gap-2 text-sm font-semibold text-slate-600"><LoaderCircle size={19} className="animate-spin text-blue-600" />Loading appointments…</div>
    <div className="space-y-3" aria-hidden="true">
      {[0, 1, 2].map(item => <div key={item} className="overflow-hidden rounded-2xl border border-slate-100 p-4">
        <div className="h-4 w-40 animate-pulse rounded bg-slate-100" />
        <div className="mt-4 grid gap-2 sm:grid-cols-2"><div className="h-3 w-11/12 animate-pulse rounded bg-slate-100" /><div className="h-3 w-3/4 animate-pulse rounded bg-slate-100" /><div className="h-3 w-4/5 animate-pulse rounded bg-slate-100" /><div className="h-3 w-2/3 animate-pulse rounded bg-slate-100" /></div>
      </div>)}
    </div>
  </section>
}
