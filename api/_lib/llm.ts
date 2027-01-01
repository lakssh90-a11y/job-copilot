export type Provider = 'claude' | 'openai' | 'gemini'

export async function callLLM(provider: Provider, key: string, model: string, system: string, user: string): Promise<unknown> {
  const req = {
    claude: {
      url: 'https://api.anthropic.com/v1/messages',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: { model, max_tokens: 4000, system, messages: [{ role: 'user', content: user }] },
    },
    openai: {
      url: 'https://api.openai.com/v1/chat/completions',
      headers: { authorization: `Bearer ${key}` },
      body: { model, response_format: { type: 'json_object' }, messages: [{ role: 'system', content: system }, { role: 'user', content: user }] },
    },
    gemini: {
      url: `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      headers: { 'x-goog-api-key': key },
      body: { systemInstruction: { parts: [{ text: system }] }, contents: [{ role: 'user', parts: [{ text: user }] }], generationConfig: { responseMimeType: 'application/json' } },
    },
  }[provider]
  const res = await fetch(req.url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', ...(req.headers as unknown as Record<string, string>) },
    body: JSON.stringify(req.body),
  })
  if (!res.ok) throw new Error(`The AI provider returned ${res.status}. Check your key, model name and quota.`)
  const data: any = await res.json()
  const text: string =
    provider === 'claude' ? (data.content ?? []).filter((b: any) => b.type === 'text').map((b: any) => b.text).join('')
    : provider === 'openai' ? data.choices?.[0]?.message?.content ?? ''
    : (data.candidates?.[0]?.content?.parts ?? []).filter((p: any) => !p.thought).map((p: any) => p.text ?? '').join('')
  try {
    return JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1))
  } catch {
    throw new Error('The AI reply was not valid JSON. Try again.')
  }
}
