import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { STAGES, type Job, type Stage } from './data'

type Props = { jobs: Job[]; setJobs: Dispatch<SetStateAction<Job[]>> }

export default function Board({ jobs, setJobs }: Props) {
  const [query, setQuery] = useState('')
  const [confirmId, setConfirmId] = useState('')
  const update = (id: string, patch: Partial<Job>) =>
    setJobs(list => list.map(j => (j.id === id ? { ...j, ...patch } : j)))

  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const f = new FormData(form)
    const text = (k: string) => String(f.get(k) ?? '').trim()
    if (!text('title') || !text('company')) return
    setJobs(list => [...list, { id: crypto.randomUUID(), title: text('title'), company: text('company'),
      location: text('location'), stage: 'Saved', notes: '', followUp: '' }])
    setQuery('')
    form.reset()
  }
  const shown = jobs.filter(j => `${j.title} ${j.company} ${j.location}`.toLowerCase().includes(query.toLowerCase()))

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">Tracker</h1>
      <form onSubmit={add} className="grid gap-2 sm:grid-cols-4">
        <input className="field" name="title" placeholder="Job title" required />
        <input className="field" name="company" placeholder="Company" required />
        <input className="field" name="location" placeholder="Location" />
        <button className="rounded-md bg-emerald-400 px-3 py-2 font-medium text-slate-900 hover:bg-emerald-300">Add job</button>
      </form>
      <input className="field" aria-label="Search jobs" placeholder="Search title, company or location" value={query} onChange={e => setQuery(e.target.value)} />
      <div className="flex gap-3 overflow-x-auto pb-3">
        {STAGES.map(stage => (
          <section key={stage} className="w-64 shrink-0 space-y-2"
            onDragOver={e => e.preventDefault()}
            onDrop={e => { e.preventDefault(); update(e.dataTransfer.getData('id'), { stage }) }}>
            <h2 className="font-medium text-slate-300">{stage} ({shown.filter(j => j.stage === stage).length})</h2>
            {shown.filter(j => j.stage === stage).map(j => (
              <article key={j.id} draggable onDragStart={e => e.dataTransfer.setData('id', j.id)} className="panel space-y-2 p-3 text-sm">
                <div>
                  <h3 className="font-medium">{j.title}</h3>
                  <p className="text-slate-400">{j.company}{j.location && `, ${j.location}`}</p>
                  {j.match !== undefined && <p className="text-amber-300">{j.match}% match</p>}
                </div>
                <select aria-label="Stage" className="field" value={j.stage} onChange={e => update(j.id, { stage: e.target.value as Stage })}>
                  {STAGES.map(s => <option key={s}>{s}</option>)}
                </select>
                <textarea aria-label="Notes" className="field" rows={2} placeholder="Notes" value={j.notes} onChange={e => update(j.id, { notes: e.target.value })} />
                <label className="block text-slate-400">Follow up on
                  <input type="date" className="field" value={j.followUp} onChange={e => update(j.id, { followUp: e.target.value })} />
                </label>
                <button className="text-slate-400 hover:text-red-300"
                  onClick={() => confirmId === j.id ? setJobs(list => list.filter(x => x.id !== j.id)) : setConfirmId(j.id)}>
                  {confirmId === j.id ? 'Confirm delete' : 'Delete'}
                </button>
              </article>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
