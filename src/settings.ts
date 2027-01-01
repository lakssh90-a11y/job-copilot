export const MODELS = { claude: 'claude-sonnet-5-6', openai: 'gpt-6-luna', gemini: 'gemini-3.8-flash' }
export type Provider = keyof typeof MODELS
export interface Settings { provider: Provider; model: string; apiKey: string; adzunaId?: string; adzunaKey?: string; rapidKey?: string; serpKey?: string; boards?: string }
const KEY = 'job-copilot:settings'
export function loadSettings(): Settings {
  const fallback: Settings = { provider: 'claude', model: MODELS.claude, apiKey: '' }
  try { return { ...fallback, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') } } catch { return fallback }
}
export function saveSettings(s: Settings) {
  try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* storage blocked */ }
}
