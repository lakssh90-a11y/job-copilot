export interface Analysis {
  role: string; years: number | null; skills: string[]; tools: string[]; achievements: string[]
  weakSpots: string[]; score: number; checks: { label: string; got: number; max: number; fix: string }[]
}
export const SKILLS = ['C#', 'C++', 'C', '.NET', 'Python', 'Java', 'JavaScript', 'TypeScript', 'React', 'Node.js', 'SQL', 'VB.NET', 'WPF', 'WinForms', 'MVVM', 'gRPC', 'REST', 'I2C', 'SPI', 'UART', 'USB', 'SCPI', 'STM32', 'RTOS', 'Embedded', 'Device Drivers', 'Test Automation', 'AWS', 'Azure']
export const TOOLS = ['Git', 'Perforce', 'Docker', 'Kubernetes', 'Jenkins', 'Visual Studio', 'VS Code', 'Jira', 'Linux', 'Oscilloscope', 'Protocol Analyzer', 'NI-VISA', 'Postman']
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
export const found = (list: string[], text: string) =>
  list.filter(t => new RegExp(`(?<![A-Za-z0-9])${esc(t)}(?![A-Za-z0-9+#])`, 'i').test(text))

// Estimate from the experience section's date ranges, falling back to "N years".
function years(text: string): number | null {
  const section = text.match(/^\s*(?:work |professional )?(?:experience|employment)\b[\s\S]*?(?=^\s*(?:education|projects|skills|certifications)\b|(?![\s\S]))/im)?.[0] ?? ''
  const date = String.raw`(?:(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\.?\s+)?((?:19|20)\d\d)`
  const months = 'janfebmaraprmayjunjulaugsepoctnovdec'
  const at = (m: string | undefined, y: string) => +y * 12 + (m ? months.indexOf(m.toLowerCase()) / 3 : 0)
  const now = new Date().getFullYear() * 12 + new Date().getMonth()
  const spans = [...section.matchAll(new RegExp(`${date}\\s*(?:-|–|—|to)\\s*(?:(present|current)|${date})`, 'gi'))]
    .map(m => [at(m[1], m[2]), m[3] ? now : at(m[4], m[5])])
  if (spans.length) return Math.round((Math.max(...spans.map(s => s[1])) - Math.min(...spans.map(s => s[0]))) / 1.2) / 10
  const said = text.match(/(\d+(?:\.\d+)?)\+?\s*years?/i)
  return said ? +said[1] : null
}

export function analyze(text: string): Analysis {
  const lines = text.split('\n').map(l => l.trim()).filter(Boolean)
  const words = text.split(/\s+/).filter(Boolean).length
  const skills = found(SKILLS, text)
  const achievements = lines.filter(l => l.length > 30 && /\d+\s*(%|x\b|ms\b|hours?\b|users?\b|units?\b|testers?\b)/i.test(l))
  const verbs = lines.filter(l => /^[•\-*]?\s*(built|led|designed|developed|reduced|improved|automated|migrated|delivered|created|implemented|wrote|tested)\b/i.test(l)).length
  const check = (label: string, max: number, ratio: number, fix: string) => ({ label, max, got: Math.round(max * Math.min(1, ratio)), fix })
  const has = (re: RegExp) => (re.test(text) ? 1 : 0)
  const checks = [
    check('Email address', 10, has(/[\w.+-]+@[\w-]+\.\w+/), 'Add an email address at the top.'),
    check('Phone number', 10, has(/\+?\d[\d\s-]{8,}\d/), 'Add a phone number.'),
    check('Experience section', 15, has(/^\s*(work |professional )?experience|^\s*employment/im), 'Add a heading named “Experience”.'),
    check('Skills section', 10, has(/^\s*(technical )?skills/im), 'Add a heading named “Skills”.'),
    check('Education section', 10, has(/^\s*education/im), 'Add a heading named “Education”.'),
    check('Recognised skills', 15, skills.length / 8, 'Name the languages, protocols and frameworks you have really used.'),
    check('Quantified results', 15, achievements.length / 4, 'Add true numbers to bullets: time saved, defects cut, units covered.'),
    check('Action verbs', 5, verbs / 4, 'Start bullets with verbs such as Built, Reduced or Automated.'),
    check('Length', 10, words < 300 ? words / 300 : words <= 900 ? 1 : 900 / words, 'Aim for 300 to 900 words.'),
  ]
  const role = lines.slice(0, 8).find(l => l.length < 70 && /engineer|developer|analyst|manager|designer|scientist|consultant/i.test(l)) ?? 'Not detected'
  return {
    role, years: years(text), skills, tools: found(TOOLS, text), achievements, checks,
    score: checks.reduce((s, c) => s + c.got, 0),
    weakSpots: checks.filter(c => c.got < c.max).map(c => c.fix),
  }
}
