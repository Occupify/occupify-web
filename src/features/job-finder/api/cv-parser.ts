import type { ParsedCvProfile } from '../types/index.ts'
import { POPULAR_IT_SKILLS } from './constants.ts'
import { parseCvOnBackend, uploadCvToJobFinder } from './job-finder-api.ts'

const SKILL_ALIASES: Record<string, string> = {
  reactjs: 'react',
  'react.js': 'react',
  nextjs: 'next.js',
  nodejs: 'node.js',
  vuejs: 'vue.js',
  postgres: 'postgresql',
  k8s: 'kubernetes',
  genai: 'generative ai',
  golang: 'go',
  springboot: 'spring boot',
  restful: 'rest api',
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  const chunkSize = 0x8000
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize))
  }
  return btoa(binary)
}

async function extractPdfTextClient(file: File): Promise<string> {
  // Lazy-load pdfjs-dist only when a user uploads a PDF CV
  const pdfjs = await import('pdfjs-dist')
  const workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString()
  pdfjs.GlobalWorkerOptions.workerSrc = workerSrc

  const data = new Uint8Array(await file.arrayBuffer())
  const doc = await pdfjs.getDocument({ data }).promise
  const pages: string[] = []
  const maxPages = Math.min(doc.numPages, 6)
  for (let p = 1; p <= maxPages; p++) {
    const page = await doc.getPage(p)
    const content = await page.getTextContent()
    const pageText = content.items.map((item) => ('str' in item ? item.str : '')).join(' ')
    pages.push(pageText)
  }
  return pages.join('\n').replace(/\s+/g, ' ').trim()
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function extractSkillsFromText(text: string, knownSkills: string[]): string[] {
  const lower = ` ${text.toLowerCase()} `
  const pool = knownSkills.length > 0 ? knownSkills : POPULAR_IT_SKILLS
  const matched: string[] = []
  const seen = new Set<string>()

  const hasTerm = (term: string) => {
    const re = new RegExp(`(?<![a-z0-9+#])${escapeRegExp(term.toLowerCase())}(?![a-z0-9+#])`, 'i')
    return re.test(lower)
  }

  for (const [alias, canonical] of Object.entries(SKILL_ALIASES)) {
    if (!seen.has(canonical) && hasTerm(alias)) {
      seen.add(canonical)
      matched.push(canonical)
    }
  }

  for (const sk of pool) {
    const clean = sk.trim()
    const low = clean.toLowerCase()
    if (low.length < 2 || seen.has(low)) continue
    if (hasTerm(low)) {
      seen.add(low)
      matched.push(clean)
    }
  }

  return matched.slice(0, 12)
}

export function inferRoleClient(text: string, skills: string[]): string | null {
  const blob = `${text} ${skills.join(' ')}`.toLowerCase()
  if (
    /(pytorch|tensorflow|deep learning|machine learning|llm|nlp|generative ai|agentic ai)/.test(
      blob,
    )
  ) {
    return 'ai'
  }
  if (/(data engineer|apache spark|kafka|etl|data warehouse|data analyst|sql)/.test(blob)) {
    return 'data'
  }
  if (/(devops|kubernetes|terraform|ci\/cd|aws|cloud|sre)/.test(blob)) {
    return 'devops_cloud'
  }
  if (/(business analyst|scrum|product owner|project manager)/.test(blob)) {
    return 'project'
  }
  if (
    /(react|typescript|java|python|fastapi|spring|node\.js|backend|frontend|software)/.test(blob)
  ) {
    return 'software'
  }
  return null
}

export function inferLevelAndExpClient(text: string): {
  level: string | null
  experienceYears: number | null
} {
  const lower = text.toLowerCase()
  let experienceYears: number | null = null
  const expMatches = [...lower.matchAll(/(\d+(?:\.\d+)?)\s*(?:\+)?\s*(?:years?|yrs?|năm)/g)]
  const nums = expMatches
    .map((m) => Number(m[1]))
    .filter((n) => Number.isFinite(n) && n > 0 && n <= 25)
  if (nums.length > 0) experienceYears = Math.max(...nums)

  let level: string | null = null
  if (/\b(principal|staff|tech\s*lead|team\s*lead|architect)\b/.test(lower)) level = 'Lead'
  else if (/\bsenior\b/.test(lower) || (experienceYears != null && experienceYears >= 4))
    level = 'Senior'
  else if (
    /\bmiddle\b|\bmid-?level\b/.test(lower) ||
    (experienceYears != null && experienceYears >= 2)
  )
    level = 'Middle'
  else if (/\bjunior\b/.test(lower) || (experienceYears != null && experienceYears >= 1))
    level = 'Junior'
  else if (/\bfresher\b|\bgraduate\b/.test(lower)) level = 'Fresher'
  else if (/\bintern\b|thực tập/.test(lower)) level = 'Intern'

  return { level, experienceYears }
}

export async function parseCvFile(file: File, knownSkills: string[]): Promise<ParsedCvProfile> {
  // 1. Primary path: upload directly to POST /api/jobs/cv (server parses, embeds, and stores CV)
  const uploaded = await uploadCvToJobFinder(file)
  if (uploaded) {
    const profile = uploaded.extracted_profile
    return {
      cvId: uploaded.cv_id,
      filename: uploaded.original_filename || file.name,
      skills: profile.skills,
      role: profile.inferred_role,
      level: profile.inferred_level,
      experienceYears: profile.experience_years,
      summaryText: profile.summary_text,
      source: 'live',
    }
  }

  // 2. Fallback: extract text client-side / legacy parse endpoint
  const lowerName = file.name.toLowerCase()
  let extractedText = ''
  let contentBase64: string | undefined

  if (lowerName.endsWith('.pdf')) {
    extractedText = await extractPdfTextClient(file)
  } else if (lowerName.endsWith('.docx')) {
    contentBase64 = arrayBufferToBase64(await file.arrayBuffer())
  } else {
    extractedText = (await file.text()).replace(/\s+/g, ' ').trim()
  }

  const backendResult = await parseCvOnBackend({
    filename: file.name,
    extracted_text: extractedText || undefined,
    content_base64: contentBase64,
  })

  if (backendResult) {
    return {
      filename: backendResult.filename,
      skills: backendResult.skills,
      role: backendResult.role,
      level: backendResult.level,
      experienceYears: backendResult.experience_years,
      summaryText: backendResult.summary_text,
      source: 'live',
    }
  }

  if (!extractedText) {
    if (lowerName.endsWith('.docx')) {
      throw new Error(
        'Chế độ Offline chưa đọc được tệp .docx. Hãy bật backend hoặc dùng tệp .pdf / .txt.',
      )
    }
    throw new Error('Không đọc được nội dung văn bản từ tệp CV này.')
  }

  const skills = extractSkillsFromText(extractedText, knownSkills)
  const role = inferRoleClient(extractedText, skills)
  const { level, experienceYears } = inferLevelAndExpClient(extractedText)

  return {
    filename: file.name,
    skills,
    role,
    level,
    experienceYears,
    summaryText: extractedText.slice(0, 280),
    source: 'offline',
  }
}
