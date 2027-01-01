export interface Listing {
  id: string; source: string; company: string; title: string; location: string
  url: string; description: string; posted?: string; salary?: number
}
const strip = (s = '') => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&amp;/g, ' ').replace(/\s+/g, ' ').trim()
const iso = (v: any) => (v && !isNaN(+new Date(v)) ? new Date(v).toISOString() : undefined)
async function get(url: string, headers?: Record<string, string>): Promise<any> {
  const res = await fetch(url, { headers, signal: AbortSignal.timeout(9000) })
  if (!res.ok) throw new Error(`returned ${res.status}`)
  return res.json()
}
const qs = (o: Record<string, string>) => new URLSearchParams(o).toString()

async function board(type: string, token: string): Promise<Listing[]> {
  const out = (x: Omit<Listing, 'source' | 'company'>): Listing => ({ ...x, source: type, company: token })
  if (type === 'greenhouse') return (await get(`https://boards-api.greenhouse.io/v1/boards/${token}/jobs?content=true`)).jobs.map((j: any) =>
    out({ id: String(j.id), title: j.title, location: j.location?.name ?? '', url: j.absolute_url, description: strip(j.content), posted: iso(j.first_published) }))
  if (type === 'lever') return (await get(`https://api.lever.co/v0/postings/${token}?mode=json`)).map((j: any) =>
    out({ id: j.id, title: j.text, location: j.categories?.location ?? '', url: j.hostedUrl, posted: iso(j.createdAt),
      description: [j.descriptionPlain, ...(j.lists ?? []).map((l: any) => `${l.text} ${strip(l.content)}`), j.additionalPlain].join(' ') }))
  if (type === 'ashby') return (await get(`https://api.ashbyhq.com/posting-api/job-board/${token}`)).jobs.map((j: any) =>
    out({ id: j.id, title: j.title, location: j.location ?? '', url: j.jobUrl, description: j.descriptionPlain ?? '', posted: iso(j.publishedAt) }))
  throw new Error('unknown board type')
}

export async function POST(request: Request) {
  const b = await request.json().catch(() => null)
  if (!b) return Response.json({ error: 'Bad request.' }, { status: 400 })
  const q = String(b.q ?? '').slice(0, 100), city = String(b.city ?? '').slice(0, 60)
  const region = ['in', 'us', 'gb', 'remote'].includes(b.region) ? b.region : 'in'
  const days = [1, 7, 30].includes(b.days) ? b.days : 30
  const k = b.keys ?? {}
  const country = region === 'remote' ? 'in' : region
  const place = city || { in: 'India', us: 'United States', gb: 'United Kingdom', remote: 'remote' }[region as 'in']
  const tasks: [string, Promise<Listing[]>][] = []

  if (!b.jobId && k.adzunaId && k.adzunaKey) tasks.push(['Adzuna', get(`https://api.adzuna.com/v1/api/jobs/${country}/search/1?${qs({
    app_id: k.adzunaId, app_key: k.adzunaKey, what: region === 'remote' ? `${q} remote` : q, where: city, max_days_old: String(days), results_per_page: '30' })}`)
    .then(d => d.results.map((j: any) => ({ id: String(j.id), source: 'Adzuna', company: j.company?.display_name ?? 'Unknown', title: strip(j.title),
      location: j.location?.display_name ?? '', url: j.redirect_url, description: strip(j.description), posted: iso(j.created), salary: j.salary_max })))])
  if (!b.jobId && k.rapidKey) tasks.push(['JSearch', get(`https://jsearch.p.rapidapi.com/search-v2?${qs({
    query: `${q} in ${place}`, country, date_posted: days === 1 ? 'today' : days === 7 ? 'week' : 'month', work_from_home: String(region === 'remote') })}`,
    { 'x-rapidapi-key': k.rapidKey, 'x-rapidapi-host': 'jsearch.p.rapidapi.com' })
    .then(d => (d.data?.jobs ?? []).map((j: any) => ({ id: j.job_id, source: 'JSearch', company: j.employer_name ?? 'Unknown', title: j.job_title,
      location: j.job_location ?? '', url: j.job_apply_link, description: j.job_description ?? '', posted: iso(j.job_posted_at_datetime_utc),
      salary: j.job_salary_period === 'YEAR' ? j.job_max_salary : undefined })))])
  if (!b.jobId && k.serpKey) tasks.push(['SerpApi', get(`https://serpapi.com/search.json?${qs({ engine: 'google_jobs', q: `${q} ${place}`, api_key: k.serpKey })}`)
    .then(d => (d.jobs_results ?? []).map((j: any) => ({ id: j.job_id, source: 'SerpApi', company: j.company_name, title: j.title,
      location: j.location ?? '', url: j.apply_options?.[0]?.link ?? j.share_link, description: j.description ?? '' })))])

  const words = q.toLowerCase().split(/\s+/).filter(Boolean)
  for (const x of (Array.isArray(b.boards) ? b.boards.slice(0, 10) : [])) {
    const [type, token] = String(x).trim().split(':')
    if (!/^[\w-]+$/.test(token ?? '')) continue
    tasks.push([`${type}:${token}`, board(type, token).then(list => list.filter(j => b.jobId ? j.id === String(b.jobId)
      : words.every(w => j.title.toLowerCase().includes(w)) &&
        (region === 'remote' ? /remote/i.test(j.location) : j.location.toLowerCase().includes(city.toLowerCase()))))])
  }
  const done = await Promise.allSettled(tasks.map(t => t[1]))
  return Response.json({
    jobs: done.flatMap(r => (r.status === 'fulfilled' ? r.value : [])),
    errors: done.flatMap((r, i) => (r.status === 'rejected' ? [`${tasks[i][0]}: ${r.reason?.message ?? 'failed'}`] : [])),
  })
}
