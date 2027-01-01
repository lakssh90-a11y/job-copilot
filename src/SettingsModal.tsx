import { useEffect, useRef, useState } from 'react'
import { loadSettings, saveSettings, MODELS, type Provider } from './settings'

export default function SettingsModal({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const [s, setS] = useState(loadSettings)
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal() }, [])
  return (
    <dialog ref={ref} onClose={onClose} className="panel m-auto w-[min(26rem,92vw)] space-y-3 p-5 text-slate-100 backdrop:bg-black/60">
      <h2 className="text-lg font-semibold">Settings</h2>
      <label className="block">AI provider
        <select className="field" value={s.provider} onChange={e => { const p = e.target.value as Provider; setS({ ...s, provider: p, model: MODELS[p], apiKey: '' }) }}>
          <option value="claude">Claude</option><option value="openai">OpenAI</option><option value="gemini">Gemini</option>
        </select>
      </label>
      <label className="block">Model
        <input className="field" value={s.model} onChange={e => setS({ ...s, model: e.target.value })} />
      </label>
      <label className="block">API key
        <input className="field" type="password" autoComplete="off" value={s.apiKey} onChange={e => setS({ ...s, apiKey: e.target.value.trim() })} />
      </label>
      {([['adzunaId', 'Adzuna app ID'], ['adzunaKey', 'Adzuna app key'], ['rapidKey', 'JSearch (RapidAPI) key'], ['serpKey', 'SerpApi key'], ['boards', 'Company boards, e.g. greenhouse:name, lever:name']] as const).map(([k, label]) => (
        <label key={k} className="block">{label}
          <input className="field" type={k === 'boards' ? 'text' : 'password'} autoComplete="off" value={s[k] ?? ''} onChange={e => setS({ ...s, [k]: e.target.value })} />
        </label>
      ))}
      <p className="text-sm text-slate-400">Saved in this browser. Don’t save a key on a shared computer.</p>
      <div className="flex justify-end gap-3">
        <button onClick={() => ref.current?.close()} className="px-3 py-2 text-slate-400">Cancel</button>
        <button onClick={() => { saveSettings(s); ref.current?.close() }} className="rounded-md bg-emerald-400 px-3 py-2 font-medium text-slate-900">Save settings</button>
      </div>
    </dialog>
  )
}
