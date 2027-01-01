import { useEffect, useState } from 'react'
import { analyze, type Analysis } from './analyze'
import { extractText } from './extract'
import { loadSettings } from '../settings'

const KEY = 'job-copilot:resume'
const SAMPLE = `Asha Rao
Software Engineer
asha@example.com  +91 90000 00000

Experience
Developer, Sample Systems, Jun 2023 - Present
- Automated regression tests in Python, reducing run time by 40%
- Built a WPF tool in C# used by 25 users

Skills
C#, .NET, Python, SQL, Git

Education
B.Tech, 2019 - 2023`

function stored(): { text: string; result: Analysis | null } {
  try { return JSON.parse(localStorage.getItem(KEY) ?? 'null') ?? { text: '', result: null } }
  catch { return { text: '', result: null } }
}

export default function Resume({ openSettings }: { openSettings: () => void }) {
  const [{ text, result }, setState] = useState(stored)
  const [busy, setBusy] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify({ text, result })) } catch { /* storage blocked */ }
  }, [text, result])

  async function run(label: string, task: () => Promise<void>) {
    setBusy(label); setError('')
    try { await task() } catch (e) { setError(e instanceof Error ? e.message : 'Something went wrong.') }
    setBusy('')
  }
  const upload = (file: File) => run('Reading file', async () => {
    const t = await extractText(file)
    setState({ text: t, result: analyze(t) })
  })
  const askAI = () => {
    const s = loadSettings()
    if (!s.apiKey) return openSettings()
    run('Asking AI', async () => {
      const res = await fetch('/api/resume/parse', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...s, text }) })
      const data = await res.json().catch(() => null)
      if (!res.ok || !data) throw new Error(data?.error ?? 'The API is not running. Use “vercel dev” or a Vercel deployment.')
      const local = analyze(text)
      const list = (v: unknown, d: string[]) => (Array.isArray(v) ? v.map(String) : d)
      setState({ text, result: { ...local,
        role: typeof data.role === 'string' ? data.role : local.role,
        years: typeof data.years === 'number' ? data.years : local.years,
        skills: list(data.skills, local.skills), tools: list(data.tools, local.tools),
        achievements: list(data.achievements, local.achievements),
        weakSpots: [...new Set([...local.weakSpots, ...list(data.weakSpots, [])])] } })
    })
  }
  const button = 'rounded-md border border-slate-600 px-3 py-2 hover:border-emerald-400 disabled:opacity-40'
  const ready = text.length >= 100 && !busy

  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl font-semibold">Resume</h1>
      <input type="file" aria-label="Upload resume" accept=".pdf,.docx,.txt" className="field" disabled={!!busy}
        onChange={e => { const f = e.target.files?.[0]; if (f) upload(f); e.target.value = '' }} />
      <textarea className="field" rows={10} aria-label="Resume text" placeholder="Or paste your resume text here" value={text}
        onChange={e => setState({ text: e.target.value, result: null })} />
      <div className="flex flex-wrap gap-2">
        <button className={button} disabled={!ready} onClick={() => setState({ text, result: analyze(text) })}>Check resume</button>
        <button className={button} disabled={!ready} onClick={askAI}>Analyze with AI</button>
        <button className={button} disabled={!!busy} onClick={() => setState({ text: SAMPLE, result: analyze(SAMPLE) })}>Try sample resume</button>
      </div>
      <p className="text-sm text-slate-400">Checking runs in your browser. AI analysis sends the text to your chosen provider.</p>
      {busy && <p role="status">{busy}…</p>}
      {error && <p role="alert" className="text-red-300">{error}</p>}
      {result && (
        <div className="grid gap-4 md:grid-cols-2">
          <section className="panel space-y-2 p-4">
            <h2 className="text-lg font-semibold">ATS health: <span className="text-amber-300">{result.score}/100</span></h2>
            {result.checks.map(c => (
              <div key={c.label} className="text-sm">
                <div className="flex justify-between"><span>{c.label}</span><span>{c.got}/{c.max}</span></div>
                <div className="h-1.5 rounded bg-slate-700"><div className="h-full rounded bg-emerald-400" style={{ width: `${(c.got / c.max) * 100}%` }} /></div>
              </div>
            ))}
          </section>
          <section className="panel space-y-2 p-4">
            <p><b>Role:</b> {result.role}</p>
            <p><b>Experience:</b> {result.years === null ? 'Not detected' : `about ${result.years} years`}</p>
            <p><b>Skills:</b> {result.skills.join(', ') || 'None detected'}</p>
            <p><b>Tools:</b> {result.tools.join(', ') || 'None detected'}</p>
          </section>
          {([['Achievements', result.achievements], ['Fixes and weak spots', result.weakSpots]] as const).map(([title, items]) => (
            <section key={title} className="panel p-4">
              <h2 className="mb-2 font-medium">{title}</h2>
              <ul className="list-disc space-y-1 pl-5 text-sm">
                {items.length ? items.map(i => <li key={i}>{i}</li>) : <li>None found</li>}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  )
}
