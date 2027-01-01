import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { STAGES, type Job } from './data'

export default function Dashboard({ jobs }: { jobs: Job[] }) {
  const scored = jobs.filter(j => j.match !== undefined)
  const avg = scored.length ? Math.round(scored.reduce((s, j) => s + j.match!, 0) / scored.length) : 0
  const due = jobs.filter(j => j.followUp).sort((a, b) => a.followUp.localeCompare(b.followUp))
  const data = STAGES.map(stage => ({ stage, count: jobs.filter(j => j.stage === stage).length }))

  return (
    <div className="grid gap-4 lg:grid-cols-3">
      <h1 className="text-2xl font-semibold lg:col-span-3">Your pipeline: {jobs.length} jobs</h1>
      <section className="panel h-72 p-4 lg:col-span-2">
        <ResponsiveContainer>
          <BarChart data={data}>
            <XAxis dataKey="stage" stroke="#8fa3b0" fontSize={11} />
            <YAxis allowDecimals={false} stroke="#8fa3b0" width={28} />
            <Tooltip cursor={false} contentStyle={{ background: '#101a22', border: '1px solid #334754' }} />
            <Bar dataKey="count" fill="#34d399" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </section>
      <section className="panel flex flex-col items-center justify-center p-4">
        <div className="grid size-36 place-items-center rounded-full" style={{ background: `conic-gradient(#fbbf24 ${avg}%, #273844 0)` }}>
          <div className="grid size-28 place-items-center rounded-full bg-[#17242e] text-3xl font-semibold">{avg}%</div>
        </div>
        <p className="mt-3 text-slate-400">Average match</p>
      </section>
      <section className="panel p-4 lg:col-span-3">
        <h2 className="mb-2 font-medium">Follow-ups</h2>
        {due.length === 0 && <p className="text-slate-400">Set a follow-up date on a tracker card to see it here.</p>}
        {due.map(j => (
          <p key={j.id} className="flex justify-between gap-3 border-t border-slate-700 py-2">
            <span>{j.title}, {j.company}</span><span className="text-amber-300">{j.followUp}</span>
          </p>
        ))}
      </section>
    </div>
  )
}
