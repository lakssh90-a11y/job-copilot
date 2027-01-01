import { useEffect, useState } from 'react'
import { LayoutDashboard, KanbanSquare, FileText, Settings, Search } from 'lucide-react'
import Dashboard from './Dashboard'
import Board from './Board'
import Jobs from './jobs/Jobs'
import Resume from './resume/Resume'
import SettingsModal from './SettingsModal'
import { DEMO, load, save, type Job } from './data'

const TABS = [
  { id: 'dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { id: 'tracker', label: 'Tracker', Icon: KanbanSquare },
  { id: 'resume', label: 'Resume', Icon: FileText },
  { id: 'jobs', label: 'Jobs', Icon: Search },
] as const

export default function App() {
  const [tab, setTab] = useState<(typeof TABS)[number]['id']>('dashboard')
  const [jobs, setJobs] = useState<Job[]>(load)
  useEffect(() => save(jobs), [jobs])
  const [settings, setSettings] = useState(false)

  return (
    <div className="min-h-dvh md:flex">
      <nav className="fixed inset-x-0 bottom-0 z-10 flex border-t border-slate-700 bg-[#131f28] pb-[env(safe-area-inset-bottom)] md:static md:w-56 md:flex-col md:border-r md:border-t-0 md:p-3">
        <div className="hidden px-3 py-2 text-lg font-semibold text-emerald-400 md:block">Job Copilot</div>
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} onClick={() => setTab(id)} aria-current={tab === id ? 'page' : undefined}
            className={`flex flex-1 flex-col items-center justify-center gap-1 rounded-md px-1 py-2 text-xs transition-colors md:flex-none md:flex-row md:justify-start md:gap-2 md:px-3 md:py-3 md:text-base ${tab === id ? 'bg-emerald-400/10 text-emerald-300' : 'text-slate-400 hover:text-slate-100'}`}>
            <Icon size={18} /> {label}
          </button>
        ))}
        <button onClick={() => setSettings(true)} className="flex flex-1 flex-col items-center justify-center gap-1 px-1 py-2 text-xs md:flex-row md:gap-2 md:px-3 md:py-3 md:text-base text-slate-400 hover:text-slate-100 md:flex-none md:justify-start">
          <Settings size={18} /> Settings
        </button>
        <button onClick={() => setJobs(DEMO)} className="hidden px-3 py-2 text-left text-sm text-slate-400 hover:text-amber-300 md:mt-auto md:block">
          Reset to demo data
        </button>
      </nav>
      <main className="min-w-0 flex-1 p-4 pb-24 pt-[calc(1rem+env(safe-area-inset-top))] md:p-8">
        {tab === 'dashboard' && <Dashboard jobs={jobs} />}
        {tab === 'tracker' && <Board jobs={jobs} setJobs={setJobs} />}
        {tab === 'jobs' && <Jobs tracked={jobs} setJobs={setJobs} openResume={() => setTab('resume')} />}
        {tab === 'resume' && <Resume openSettings={() => setSettings(true)} />}
      </main>
      {settings && <SettingsModal onClose={() => setSettings(false)} />}
    </div>
  )
}
