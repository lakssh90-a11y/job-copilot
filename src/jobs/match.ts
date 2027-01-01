import { analyze, found, SKILLS, TOOLS, type Analysis } from '../resume/analyze'

const STOP = new Set('about above across after also and are based being best can company for from have including into join like more must our role strong team that the their they this through using well what will with work working years you your experience skills ability looking requirements responsibilities candidate'.split(' '))
function keywords(text: string) {
  const count = new Map<string, number>()
  for (const w of text.toLowerCase().match(/[a-z][a-z+#]{3,}/g) ?? []) if (!STOP.has(w)) count.set(w, (count.get(w) ?? 0) + 1)
  return [...count].sort((a, b) => b[1] - a[1]).slice(0, 20).map(x => x[0])
}
const pct = (hit: number, all: number) => (all ? Math.round((hit / all) * 100) : null)

export function match(resume: string, jd: string, info: Analysis = analyze(resume)) {
  const wanted = found([...SKILLS, ...TOOLS], jd)
  const have = new Set(found(wanted, resume))
  const words = keywords(jd)
  const lower = resume.toLowerCase()
  const bullets = resume.split('\n').filter(l => l.trim().length > 40).join(' ').toLowerCase()
  const need = jd.match(/(\d{1,2})\s*(?:\+|(?:-|–|to)\s*\d{1,2})?\s*\+?\s*years?/i)
  const parts = [
    { label: 'Hard skills', weight: 40, value: pct(have.size, wanted.length) },
    { label: 'Experience fit', weight: 25, value: need && info.years !== null ? Math.min(100, pct(info.years, +need[1]) ?? 100) : null },
    { label: 'ATS keywords', weight: 20, value: pct(words.filter(w => lower.includes(w)).length, words.length) },
    { label: 'Project relevance', weight: 15, value: pct(words.filter(w => bullets.includes(w)).length, words.length) },
  ]
  const used = parts.filter(p => p.value !== null)
  const total = used.reduce((s, p) => s + p.weight, 0)
  return {
    parts, missing: wanted.filter(s => !have.has(s)),
    score: total ? Math.round(used.reduce((s, p) => s + p.value! * p.weight, 0) / total) : 0,
  }
}

// Each gain is the score recomputed with that one skill added.
export function quickWins(resume: string, jd: string) {
  const info = analyze(resume)
  const base = match(resume, jd, info)
  return base.missing.map(skill => ({ skill, gain: match(`${resume}\n${skill}`, jd, info).score - base.score }))
    .filter(w => w.gain > 0).sort((a, b) => b.gain - a.gain).slice(0, 6)
}
