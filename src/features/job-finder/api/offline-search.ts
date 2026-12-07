import type { JobMatchItem, JobSearchRequest, JobSearchResponse } from '../types/index.ts'
import { rawSampleJobListSchema } from './schemas.ts'

interface NormalizedJob {
  job_id: string
  title: string
  company: string
  locations: string
  job_level: string
  role_category: string
  skillsList: string[]
  required_skills: string
  salary_raw: string
  salary_min: number | null
  salary_max: number | null
  experience: string
  url: string | null
  source: string | null
  description_text: string | null
  requirements_text: string | null
  searchBlob: string
}

let cachedSampleJobs: NormalizedJob[] | null = null

export function clearOfflineJobsCache(): void {
  cachedSampleJobs = null
}

function resolvePublicDataUrl(filename: string): string {
  const baseUrl =
    typeof import.meta !== 'undefined' &&
    (import.meta as { env?: { BASE_URL?: string } }).env?.BASE_URL
      ? (import.meta as { env: { BASE_URL: string } }).env.BASE_URL
      : '/'
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
  return `${normalizedBase}data/${filename}`
}

function inferRoleCategory(title: string, skills: string[], desc: string): string {
  const text = `${title} ${skills.join(' ')} ${desc.slice(0, 400)}`.toLowerCase()
  if (
    /(ai|machine learning|deep learning|llm|nlp|computer vision|generative|agentic|pytorch|tensorflow)/.test(
      text,
    )
  ) {
    return 'ai'
  }
  if (
    /(data engineer|data architect|data analyst|etl|elt|spark|kafka|database administrator|dba|postgresql|warehouse|bi\b)/.test(
      text,
    )
  ) {
    return 'data'
  }
  if (
    /(devops|sre|cloud|kubernetes|terraform|security|infrastructure|aws|azure|ci\/cd)/.test(text)
  ) {
    return 'devops_cloud'
  }
  if (
    /(business analyst|scrum|project manager|product owner|product manager|\bba\b|\bpm\b)/.test(
      text,
    )
  ) {
    return 'project'
  }
  return 'software'
}

function inferLevel(title: string, rawLevel?: string | null): string {
  const combined = `${title} ${rawLevel ?? ''}`.toLowerCase()
  if (/(lead|principal|architect|expert|manager|head)/.test(combined)) return 'Lead'
  if (/senior/.test(combined)) return 'Senior'
  if (/middle/.test(combined)) return 'Middle'
  if (/junior/.test(combined)) return 'Junior'
  if (/fresher|mới tốt nghiệp|fresh graduate/.test(combined)) return 'Fresher'
  if (/intern|thực tập|entry|sinh viên/.test(combined)) return 'Entry'
  return 'Middle'
}

function matchesOfflineLevel(
  jobLevel: string,
  title: string,
  targetLevel?: string | null,
): boolean {
  const target = (targetLevel ?? '').trim().toLowerCase()
  if (!target) return true
  const lvl = jobLevel.trim().toLowerCase()
  const ttl = title.toLowerCase()
  if (target === 'entry' || target === 'intern') {
    return lvl === 'entry' || lvl === 'intern' || /(entry|intern|thực tập)/.test(ttl)
  }
  if (target === 'senior') {
    return (
      lvl === 'senior' || lvl === 'lead' || /(senior|lead|principal|architect|expert)/.test(ttl)
    )
  }
  return lvl.includes(target) || ttl.includes(target)
}

function inferExperience(title: string, exp?: string | null, desc?: string | null): string {
  if (exp && exp.trim()) return exp.trim()
  const text = `${title} ${(desc ?? '').slice(0, 600)}`
  const match = text.match(/(\d+(?:\s*[-–]\s*\d+)?\s*(?:\+)?\s*(?:năm|years?|yrs?))/i)
  if (match) return match[1]
  const lower = title.toLowerCase()
  if (/senior|expert|architect|lead/.test(lower)) return '3 - 5 năm'
  if (/junior/.test(lower)) return '1 - 2 năm'
  if (/fresher|intern/.test(lower)) return 'Không yêu cầu'
  return '2+ năm'
}

function parseMinExpYears(expStr: string): number {
  const match = expStr.match(/(\d+)/)
  return match ? Number(match[1]) : 0
}

function normalizeLocations(raw?: string[] | string): string {
  if (!raw) return 'Việt Nam'
  const joined = Array.isArray(raw) ? raw.join(' · ') : raw
  const cities: string[] = []
  if (/hồ chí minh|ho chi minh|thủ đức|hcm/i.test(joined)) cities.push('Hồ Chí Minh')
  if (/hà nội|ha noi|hanoi/i.test(joined)) cities.push('Hà Nội')
  if (/đà nẵng|da nang/i.test(joined)) cities.push('Đà Nẵng')
  if (/remote/i.test(joined)) cities.push('Remote')
  if (cities.length > 0) return cities.join(', ')
  return Array.isArray(raw) ? raw.slice(0, 2).join(', ') : raw
}

const TOKEN_SYNONYMS: Record<string, string[]> = {
  python: ['fastapi', 'django', 'flask', 'pytorch', 'spark', 'ai', 'ml', 'backend'],
  fastapi: ['python', 'rest', 'api', 'microservices', 'backend'],
  react: ['typescript', 'javascript', 'nextjs', 'frontend', 'vue', 'web'],
  typescript: ['react', 'javascript', 'nodejs', 'frontend', 'fullstack'],
  pytorch: ['tensorflow', 'deep learning', 'machine learning', 'ai', 'llm', 'nlp'],
  llm: ['generative ai', 'agentic ai', 'ai', 'nlp', 'pytorch', 'rag'],
  kubernetes: ['docker', 'devops', 'aws', 'cloud', 'terraform', 'ci/cd'],
  aws: ['cloud', 'devops', 'kubernetes', 'postgresql', 'aurora', 'terraform'],
  spark: ['kafka', 'big data', 'data engineering', 'etl', 'sql', 'python'],
  kafka: ['streaming', 'spark', 'data', 'microservices', 'real-time'],
  postgresql: ['sql', 'database', 'dba', 'backend', 'aws'],
  java: ['spring', 'microservices', 'backend', 'architecture'],
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(
      /[^a-z0-9+#.\sàáạảãâầấậẩẫăằắặẳẵèéẹẻẽêềếệểễìíịỉĩòóọỏõôồốộổỗơờớợởỡùúụủũưừứựửữỳýỵỷỹđ/-]/gi,
      ' ',
    )
    .split(/[\s,/]+/)
    .filter((t) => t.length >= 2)
}

async function loadSampleJobs(): Promise<NormalizedJob[]> {
  if (cachedSampleJobs) return cachedSampleJobs
  const res = await fetch(resolvePublicDataUrl('sample_jobs.json'))
  if (!res.ok) {
    throw new Error('Không thể tải dữ liệu việc làm mẫu.')
  }
  const json: unknown = await res.json()
  const rawList = rawSampleJobListSchema.parse(json)
  const seen = new Set<string>()
  const normalized: NormalizedJob[] = []

  for (const job of rawList) {
    if (/welding/i.test(job.title)) continue
    const dedupKey = `${job.title.trim().toLowerCase()}::${job.company_name.trim().toLowerCase()}`
    if (seen.has(dedupKey)) continue
    seen.add(dedupKey)

    const skillsList = Array.isArray(job.skills)
      ? job.skills.map((s) => s.trim()).filter(Boolean)
      : typeof job.skills === 'string'
        ? job.skills
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : []

    const desc = job.description_text ?? ''
    const roleCategory = inferRoleCategory(job.title, skillsList, desc)
    const jobLevel = inferLevel(job.title, job.job_level)
    const locations = normalizeLocations(job.locations)
    const experience = inferExperience(job.title, job.experience, desc)
    const salaryRaw = job.salary?.raw?.trim() || 'Thương lượng'

    normalized.push({
      job_id: job.id,
      title: job.title,
      company: job.company_name,
      locations,
      job_level: jobLevel,
      role_category: roleCategory,
      skillsList,
      required_skills: skillsList.join(', '),
      salary_raw: salaryRaw,
      salary_min: job.salary?.min_value ?? null,
      salary_max: job.salary?.max_value ?? null,
      experience,
      url: job.url ?? null,
      source: job.source ?? null,
      description_text: job.description_text ?? null,
      requirements_text: job.requirements_text ?? null,
      searchBlob:
        `${job.title} ${job.company_name} ${skillsList.join(' ')} ${roleCategory} ${jobLevel} ${locations} ${desc.slice(0, 1200)}`.toLowerCase(),
    })
  }

  cachedSampleJobs = normalized
  return normalized
}

export async function offlineSearchJobs(req: JobSearchRequest): Promise<JobSearchResponse> {
  const jobs = await loadSampleJobs()

  const queryParts: string[] = []
  if (req.skills.length > 0) queryParts.push(`Skills: ${req.skills.join(', ')}`)
  if (req.role) queryParts.push(`Role: ${req.role}`)
  if (req.description?.trim()) queryParts.push(req.description.trim())
  const queryText = queryParts.join(' ').trim() || 'Software Engineer Developer'

  const targetLocations = Array.from(
    new Set([req.location, ...(req.locations ?? [])].map((l) => (l ?? '').trim()).filter(Boolean)),
  )

  const queryTokens = new Set(tokenize(queryText))
  const expandedTokens = new Set<string>(queryTokens)
  for (const token of queryTokens) {
    const syns = TOKEN_SYNONYMS[token]
    if (syns) syns.forEach((s) => expandedTokens.add(s))
  }

  const scored = jobs.map((job) => {
    let skillsMatch = 1.0
    if (req.skills.length > 0) {
      const lowerBlob = `${job.required_skills} ${job.title}`.toLowerCase()
      const matched = req.skills.filter((sk) => {
        const clean = sk.trim().toLowerCase()
        if (!clean) return false
        if (lowerBlob.includes(clean)) return true
        const syns = TOKEN_SYNONYMS[clean] ?? []
        return syns.some((s) => lowerBlob.includes(s))
      }).length
      skillsMatch = Number((matched / req.skills.length).toFixed(4))
    }

    let expMatch = 1.0
    if (req.experience_years != null) {
      const reqExp = parseMinExpYears(job.experience)
      if (reqExp > 0 && req.experience_years < reqExp) {
        expMatch = Number(Math.max(0, 1 - (reqExp - req.experience_years) * 0.25).toFixed(4))
      }
    }

    let roleMatch = 1.0
    if (req.role) {
      roleMatch = job.role_category === req.role.toLowerCase() ? 1.0 : 0.25
    }

    let hits = 0
    for (const token of expandedTokens) {
      if (job.searchBlob.includes(token)) {
        hits += queryTokens.has(token) ? 1.4 : 0.6
      }
    }
    const tokenRatio =
      expandedTokens.size > 0 ? Math.min(1, hits / Math.max(3, queryTokens.size * 1.15)) : 0.55
    const semanticScore = Number(
      Math.min(
        0.96,
        Math.max(0.32, 0.36 + tokenRatio * 0.34 + skillsMatch * 0.16 + roleMatch * 0.12),
      ).toFixed(4),
    )

    const levelMatches = matchesOfflineLevel(job.job_level, job.title, req.level)

    const locationMatches =
      targetLocations.length === 0 ||
      targetLocations.some((loc) => job.locations.toLowerCase().includes(loc.toLowerCase()))

    return {
      job,
      semanticScore,
      skillsMatch,
      expMatch,
      roleMatch,
      levelMatches,
      locationMatches,
    }
  })

  const targetRole = (req.role ?? '').trim().toLowerCase()
  const filtered = scored.filter((item) => {
    if (!item.levelMatches || !item.locationMatches) return false
    if (targetRole && item.job.role_category !== targetRole) return false
    return true
  })

  filtered.sort((a, b) => b.semanticScore - a.semanticScore)
  const topK = req.top_k ?? 10

  const items: JobMatchItem[] = filtered.slice(0, topK).map((entry, idx) => ({
    job_id: entry.job.job_id,
    title: entry.job.title,
    company: entry.job.company,
    locations: entry.job.locations,
    job_level: entry.job.job_level,
    role_category: entry.job.role_category,
    required_skills: entry.job.required_skills,
    salary_raw: entry.job.salary_raw,
    salary_min: entry.job.salary_min,
    salary_max: entry.job.salary_max,
    experience: entry.job.experience,
    similarity: entry.semanticScore,
    rank: idx + 1,
    final_score: entry.semanticScore,
    semantic_score: entry.semanticScore,
    final_rank: idx + 1,
    url: entry.job.url,
    source: entry.job.source,
    description_text: entry.job.description_text,
    requirements_text: entry.job.requirements_text,
    skills_match: entry.skillsMatch,
    experience_match: entry.expMatch,
    role_match: entry.roleMatch,
  }))

  return {
    user_id: req.user_id || 'guest',
    total_matches: items.length,
    query_text: queryText,
    target_role: req.role ?? null,
    target_level: req.level ?? null,
    target_locations: targetLocations,
    metric: 'cosine_similarity',
    jobs: items,
  }
}
