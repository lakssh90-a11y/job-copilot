export const STAGES = ['Saved', 'Tailored', 'Applied', 'Interviewing', 'Offer', 'Rejected'] as const
export type Stage = (typeof STAGES)[number]
export interface Job {
  id: string; company: string; title: string; location: string
  stage: Stage; match?: number; notes: string; followUp: string
}
const mk = (id: string, company: string, title: string, location: string, stage: Stage, match: number, followUp = ''): Job =>
  ({ id, company, title, location, stage, match, notes: '', followUp })

// Fictional sample jobs for Demo Mode
export const DEMO: Job[] = [
  mk('1', 'Northbeam Photonics', 'Firmware Engineer', 'Hyderabad', 'Saved', 72),
  mk('2', 'Kestrel Labs', '.NET Developer', 'Remote', 'Tailored', 84),
  mk('3', 'Tarang Systems', 'Embedded Software Engineer', 'Bengaluru', 'Applied', 68, '2027-01-04'),
  mk('4', 'Orbit Instruments', 'Test Automation Engineer', 'Pune', 'Applied', 88, '2027-01-08'),
  mk('5', 'Bluefin Controls', 'Device Driver Engineer', 'Remote', 'Interviewing', 79, '2027-01-02'),
]
const KEY = 'job-copilot:jobs'
export function load(): Job[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return Array.isArray(saved) ? saved : DEMO
  } catch { return DEMO }
}
export function save(jobs: Job[]) {
  try { localStorage.setItem(KEY, JSON.stringify(jobs)) } catch { /* storage blocked: keep in memory */ }
}
