import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react'
import { match, quickWins } from './match'
import { loadSettings } from '../settings'
import type { Job } from '../data'
import type { Listing } from '../../api/jobs/search'

const ago = (d: number) => new Date(Date.now() - d * 864e5).toISOString()
const sample = (id: string, company: string, title: string, location: string, days: number, salary: number, description: string): Listing =>
  ({ id, company, title, location, salary, description, source: 'Sample', url: '', posted: ago(days) })
const SAMPLES = [
  sample('s1', 'Northbeam Photonics', 'Firmware Engineer', 'Hyderabad', 0, 1800000, 'Need 2+ years of embedded firmware in C and C++ on STM32 with RTOS. Debug I2C, SPI and UART using an oscilloscope. Git required.'),
  sample('s2', 'Kestrel Labs', '.NET Developer', 'Remote', 4, 1500000, 'Build services and WPF desktop tools in C# and .NET with gRPC and SQL. 1-3 years experience. Docker is a plus.'),
  sample('s3', 'Orbit Instruments', 'Senior Test Automation Engineer', 'Pune', 20, 2400000, 'Requires 5+ years of test automation in Python and C#, SCPI instrument control, NI-VISA, Jenkins and Linux.'),
]

function parseBoardUrl(text: string) {
  const m = text.match(/^https:\/\/(?:(?:job-)?boards\.greenhouse\.io\/([\w-]+)\/jobs|jobs\.lever\.co\/([\w-]+)|jobs\.ashbyhq\.com\/([\w-]+))\/([\w-]+)/)
  if (!m) return null
  const type = m[1] ? 'greenhouse' : m[2] ? 'lever' : 'ashby'
  return { board: `${type}:${m[1] || m[2] || m[3]}`, jobId: m[4] }
}
async function api(body: object) {
  const res = await fetch('/api/jobs/search', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw new Error('The API is not running. Use “vercel dev” or a Vercel deployment.')
  return data as { jobs: Listing[]; errors: string[] }
}
function resumeText(): string {
  try { return JSON.parse(localStorage.getItem('job-copilot:resume') ?? '{}').text ?? '' } catch { return '' }
}

type Props = { tracked: Job[]; setJobs: Dispatch<SetStateAction<Job[]>>; openResume: () => void }

export default function Jobs({ tracked, setJobs, openResume }: Props) {
  const [f, setF] = useState({ q: '', city: '', region: 'in', days: 30, level: 'any', minSalary: '' })
  const [list, setList] = useState<Listing[]>(SAMPLES)
  const [demo, setDemo] = useState(true)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState('')
  const [paste, setPaste] = useState('')
  const [open, setOpen] = useState('')
  const resume = resumeText()

  async function run(task: () => Promise<void>) {
    setBusy(true); setNote('')
    try { await task() } catch (e) { setNote(e instanceof Error ? e.message : 'Search failed.') }
    setBusy(false)
  }
  const search = (e: FormEvent) => {
    e.preventDefault()
    run(async () => {
      const s = loadSettings()
      const boards = (s.boards ?? '').split(',').map(x => x.trim()).filter(Boolean)
      if (!s.rapidKey && !s.serpKey && !(s.adzunaId && s.adzunaKey) && !boards.length) {
        setDemo(true)
        setList(SAMPLES.filter(j => `${j.title} ${j.description}`.toLowerCase().includes(f.q.toLowerCase())
          && (f.region !== 'remote' || j.location === 'Remote') && j.location.toLowerCase().includes(f.city.toLowerCase())))
        return setNote('Showing sample jobs. Add job API keys or company boards in Settings for live results.')
      }
      const data = await api({ ...f, keys: s, boards })
      setDemo(false); setList(data.jobs); setNote(data.errors.join('. '))
    })
  }
  const analyzePaste = () => run(async () => {
    const text = paste.trim()
    const link = parseBoardUrl(text)
    let job: Listing | undefined
    if (link) job = (await api({ jobId: link.jobId, boards: [link.board] })).jobs[0]
    else if (!/^https?:\/\/\S+$/.test(text) && text.length > 80)
      job = { id: crypto.randomUUID(), source: 'Pasted', company: 'Unknown company', title: text.split('\n')[0].slice(0, 80), location: '', url: '', description: text }
    if (!job) throw new Error('Only Greenhouse, Lever and Ashby links can be read. Otherwise paste the full job description.')
    const added = job
    setList(l => [added, ...l.filter(x => x.id !== added.id)]); setOpen(added.id)
    setF(v => ({ ...v, days: 30, level: 'any', minSalary: '' }))
  })

  const shown = list.filter(j => {
    const senior = /senior|lead|principal|staff|manager/i.test(j.title), junior = /junior|intern|graduate|associate|trainee/i.test(j.title)
    return (!j.posted || Date.now() - +new Date(j.posted) <= f.days * 864e5)
      && (f.level === 'any' || (f.level === 'senior' ? senior : f.level === 'junior' ? junior : !senior && !junior))
      && (!f.minSalary || (j.salary ?? 0) >= +f.minSalary)
  }).map(j => ({ j, m: resume ? match(resume, j.description) : null })).sort((a, b) => (b.m?.score ?? 0) - (a.m?.score ?? 0))

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl font-semibold">Find jobs</h1>
      <form onSubmit={search} className="grid gap-2 sm:grid-cols-3">
        <input className="field" aria-label="Role or keywords" placeholder="Role or keywords" value={f.q} onChange={e => setF({ ...f, q: e.target.value })} />
        <select className="field" aria-label="Region" value={f.region} onChange={e => setF({ ...f, region: e.target.value })}>
          <option value="in">India</option><option value="remote">Remote</option><option value="us">United States</option><option value="gb">United Kingdom</option>
        </select>
        <input className="field" aria-label="City" placeholder="City (optional)" value={f.city} onChange={e => setF({ ...f, city: e.target.value })} />
        <select className="field" aria-label="Posted" value={f.days} onChange={e => setF({ ...f, days: +e.target.value })}>
          <option value={1}>Last 24 hours</option><option value={7}>Last 7 days</option><option value={30}>Last 30 days</option>
        </select>
        <select className="field" aria-label="Level" value={f.level} onChange={e => setF({ ...f, level: e.target.value })}>
          <option value="any">Any level</option><option value="junior">Junior</option><option value="mid">Mid</option><option value="senior">Senior</option>
        </select>
        <input className="field" type="number" min="0" aria-label="Minimum salary" placeholder="Min yearly salary, local currency" value={f.minSalary} onChange={e => setF({ ...f, minSalary: e.target.value })} />
        <button disabled={busy} className="rounded-md bg-emerald-400 py-2 font-medium text-slate-900 disabled:opacity-40 sm:col-span-3">{busy ? 'Working…' : 'Search jobs'}</button>
      </form>
      <textarea className="field" rows={3} aria-label="Job link or description" placeholder="Paste a job link or description" value={paste} onChange={e => setPaste(e.target.value)} />
      <button disabled={busy || !paste.trim()} onClick={analyzePaste} className="rounded-md border border-slate-600 px-3 py-2 disabled:opacity-40">Score this job</button>
      {note && <p role="status" className="text-amber-300">{note}</p>}
      {!resume && <button onClick={openResume} className="block text-emerald-300 underline">Add your resume to see match scores</button>}
      {demo && <p className="text-sm text-slate-400">Sample jobs are fictional.</p>}
      {shown.length === 0 && <p>No jobs match. Widen the filters or search again.</p>}
      {shown.map(({ j, m }) => {
        const saved = tracked.some(t => t.title === j.title && t.company === j.company)
        return (
          <article key={j.source + j.id} className="panel space-y-2 p-4">
            <div className="flex justify-between gap-3">
              <div><h2 className="font-medium">{j.title}</h2><p className="text-sm text-slate-400">{j.company}, {j.location || 'location not listed'} ({j.source})</p></div>
              {m && <span className="text-2xl font-semibold text-amber-300">{m.score}%</span>}
            </div>
            <div className="flex flex-wrap gap-4 text-sm text-emerald-300">
              <button onClick={() => setOpen(open === j.id ? '' : j.id)}>{open === j.id ? 'Hide details' : 'Show details'}</button>
              <button disabled={saved} className="disabled:text-slate-500" onClick={() => setJobs(l => [...l, { id: crypto.randomUUID(), title: j.title, company: j.company,
                location: j.location, stage: 'Saved', match: m?.score, notes: j.url, followUp: '' }])}>{saved ? 'In tracker' : 'Save to tracker'}</button>
              {j.url.startsWith('https://') && <a href={j.url} target="_blank" rel="noreferrer">Open posting</a>}
            </div>
            {open === j.id && <div className="space-y-2 text-sm">
              {m?.parts.map(p => <div key={p.label}>
                <div className="flex justify-between"><span>{p.label}</span><span>{p.value === null ? 'Not enough information' : `${p.value}%`}</span></div>
                <div className="h-1.5 rounded bg-slate-700"><div className="h-full rounded bg-emerald-400" style={{ width: `${p.value ?? 0}%` }} /></div>
              </div>)}
              {m && quickWins(resume, j.description).map(w => <p key={w.skill}>Add <b>{w.skill}</b> if you have really used it: +{w.gain}%</p>)}
              {j.description.length < 600 && j.source !== 'Sample' && <p className="text-amber-300">Short description, so this score is less reliable.</p>}
              <p className="max-h-48 overflow-y-auto text-slate-300">{j.description}</p>
            </div>}
          </article>
        )
      })}
    </div>
  )
}
