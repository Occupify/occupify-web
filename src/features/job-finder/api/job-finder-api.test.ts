import { test } from 'node:test'
import assert from 'node:assert'
import {
  backendCvParseResponseSchema,
  buildJobSearchQueryParams,
  checkJobFinderHealth,
  clearMarketGraphCache,
  clearOfflineJobsCache,
  extractSkillsFromText,
  fetchMarketGraph,
  healthResponseSchema,
  inferLevelAndExpClient,
  inferRoleClient,
  jobSearchResponseSchema,
  marketGraphDataSchema,
  normalizeApiLevel,
  offlineSearchJobs,
  resolveJobFinderBaseUrl,
  searchJobFinderJobs,
} from './index.ts'

test('resolveJobFinderBaseUrl trims trailing slashes and falls back to apiBaseUrl', () => {
  assert.strictEqual(resolveJobFinderBaseUrl('http://localhost:8000///'), 'http://localhost:8000')
  assert.ok(resolveJobFinderBaseUrl('').length > 0)
  assert.ok(resolveJobFinderBaseUrl('   ').length > 0)
})

test('normalizeApiLevel and buildJobSearchQueryParams build valid GET /api/jobs/search params', () => {
  assert.strictEqual(normalizeApiLevel('Intern'), 'Entry')
  assert.strictEqual(normalizeApiLevel('Lead'), 'Senior')
  assert.strictEqual(normalizeApiLevel('Middle'), 'Middle')

  const params = buildJobSearchQueryParams({
    skills: ['Python', 'FastAPI'],
    level: 'Senior',
    locations: ['Hồ Chí Minh'],
    description: 'Backend',
    top_k: 20,
  })
  assert.strictEqual(params.get('top_k'), '20')
  assert.strictEqual(params.get('status'), 'RECRUITING')
  assert.strictEqual(params.get('level'), 'Senior')
  assert.strictEqual(params.get('location'), 'Hồ Chí Minh')
  assert.ok((params.get('q') ?? '').includes('Backend'))
  assert.ok((params.get('q') ?? '').includes('Python'))

  const cvParams = buildJobSearchQueryParams({
    skills: ['Python'],
    use_cv: true,
    cv_id: 'cv-123',
    description: 'AI',
    status: 'ALL',
    top_k: 10,
  })
  assert.strictEqual(cvParams.get('use_cv'), 'true')
  assert.strictEqual(cvParams.get('cv_id'), 'cv-123')
  assert.strictEqual(cvParams.get('status'), 'ALL')
  assert.strictEqual(cvParams.get('q'), 'AI')
})

test('Zod schemas validate health, job search, CV parse, and market graph payloads', () => {
  const health = healthResponseSchema.parse({
    status: 'healthy',
    indexed_jobs: 420,
    vector_dim: 1024,
  })
  assert.strictEqual(health.status, 'healthy')
  assert.strictEqual(health.indexed_jobs, 420)

  const search = jobSearchResponseSchema.parse({
    user_id: 'guest',
    total_matches: 1,
    query_text: 'Python',
    jobs: [
      {
        job_id: 'j1',
        title: 'Senior Python Backend',
        company: 'Occupify',
        locations: 'Hồ Chí Minh',
        required_skills: 'Python, FastAPI',
        salary_raw: '40 - 60 triệu',
        experience: '3 năm',
        similarity: 0.89,
        rank: 1,
      },
    ],
  })
  assert.strictEqual(search.jobs.length, 1)
  assert.strictEqual(search.metric, 'cosine_similarity')

  const cv = backendCvParseResponseSchema.parse({
    filename: 'cv.pdf',
    skills: ['Python', 'React'],
    role: 'software',
    level: 'Senior',
    experience_years: 4,
    summary_text: 'Experienced engineer',
    char_count: 20,
  })
  assert.deepStrictEqual(cv.skills, ['Python', 'React'])

  const graph = marketGraphDataSchema.parse({
    summary: { raw_crawled_jobs: 100 },
    nodes: [{ id: 'role:software', name: 'software', type: 'role', job_count: 50 }],
    edges: [],
    company_clusters: [],
  })
  assert.strictEqual(graph.nodes.length, 1)
})

test('extractSkillsFromText maps aliases and deduplicates matched skills', () => {
  const text = 'Built services with ReactJS, NextJS, k8s, Postgres, and Python.'
  const matched = extractSkillsFromText(text, ['Python', 'React', 'Kubernetes', 'PostgreSQL'])
  assert.ok(matched.includes('react'))
  assert.ok(matched.includes('next.js'))
  assert.ok(matched.includes('kubernetes'))
  assert.ok(matched.includes('postgresql'))
  assert.ok(matched.includes('Python'))
  // Should not duplicate react/React
  const reactCount = matched.filter((s) => s.toLowerCase() === 'react').length
  assert.strictEqual(reactCount, 1)
})

test('inferRoleClient and inferLevelAndExpClient detect seniority and role cleanly', () => {
  assert.strictEqual(inferRoleClient('PyTorch LLM Engineer', ['PyTorch']), 'ai')
  assert.strictEqual(inferRoleClient('Kubernetes Terraform SRE', ['AWS']), 'devops_cloud')
  assert.strictEqual(inferRoleClient('React TypeScript Frontend', ['React']), 'software')

  const senior = inferLevelAndExpClient('5+ years experience as Backend Engineer')
  assert.strictEqual(senior.experienceYears, 5)
  assert.strictEqual(senior.level, 'Senior')

  const intern = inferLevelAndExpClient('Sinh viên thực tập lập trình')
  assert.strictEqual(intern.level, 'Intern')
})

test('checkJobFinderHealth handles /api/jobs/filters 200, 503 error, and network failure', async () => {
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify({
          status_filter: 'RECRUITING',
          statuses: { RECRUITING: 5867, EXPIRED: 18, ALL: 5885 },
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        },
      )) as typeof fetch

    const ok = await checkJobFinderHealth()
    assert.strictEqual(ok.online, true)
    assert.strictEqual(ok.indexedJobs, 5867)
    assert.strictEqual(ok.vectorDim, 1024)

    globalThis.fetch = (async () =>
      new Response('Service Unavailable', { status: 503 })) as typeof fetch
    const down = await checkJobFinderHealth()
    assert.strictEqual(down.online, false)

    globalThis.fetch = (async () => {
      throw new Error('ECONNREFUSED')
    }) as typeof fetch
    const offline = await checkJobFinderHealth()
    assert.strictEqual(offline.online, false)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('searchJobFinderJobs calls GET /api/jobs/search and falls back to offline sample on failure', async () => {
  const originalFetch = globalThis.fetch
  clearOfflineJobsCache()
  try {
    // 1. Live 200 via GET /api/jobs/search
    let capturedUrl = ''
    let capturedMethod = ''
    globalThis.fetch = (async (input: string | URL | Request, init?: RequestInit) => {
      capturedUrl = typeof input === 'string' ? input : input.toString()
      capturedMethod = init?.method ?? 'GET'
      return new Response(
        JSON.stringify({
          user_id: 'guest',
          total_matches: 1,
          query_text: 'Python',
          target_locations: [],
          metric: 'cosine_similarity',
          jobs: [
            {
              job_id: 'live-1',
              title: 'AI Engineer',
              company: 'VNG',
              locations: 'Hồ Chí Minh',
              required_skills: 'Python, PyTorch',
              salary_raw: '50 triệu',
              experience: '3 năm',
              similarity: 0.92,
              rank: 1,
              url: 'https://topdev.vn/detail-jobs/ai-engineer-1',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }) as typeof fetch

    const liveResult = await searchJobFinderJobs({ skills: ['Python'], top_k: 5 })
    assert.strictEqual(capturedMethod, 'GET')
    assert.ok(capturedUrl.includes('/api/jobs/search?'))
    assert.strictEqual(liveResult.source, 'live')
    assert.strictEqual(liveResult.response.jobs[0].job_id, 'live-1')

    // 2. Fallback to offline sample dataset when API fails
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('/api/jobs/search')) {
        return new Response('Backend Down', { status: 503 })
      }
      return new Response(
        JSON.stringify([
          {
            id: 'sample-1',
            title: 'Senior Python FastAPI Developer',
            company_name: 'FPT Software',
            locations: ['Hồ Chí Minh'],
            skills: ['Python', 'FastAPI', 'PostgreSQL'],
            salary: { raw: '35 - 50 triệu', min_value: 35, max_value: 50 },
            description_text: 'Backend microservices in Python and FastAPI',
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }) as typeof fetch

    const offlineResult = await searchJobFinderJobs({
      skills: ['Python'],
      description: 'FastAPI',
      top_k: 5,
    })
    assert.strictEqual(offlineResult.source, 'offline')
    assert.strictEqual(offlineResult.response.jobs.length, 1)
    assert.strictEqual(offlineResult.response.jobs[0].job_id, 'sample-1')
  } finally {
    globalThis.fetch = originalFetch
    clearOfflineJobsCache()
  }
})

test('fetchMarketGraph falls back to static vn_market_graph.json when API is unreachable', async () => {
  const originalFetch = globalThis.fetch
  clearMarketGraphCache()
  try {
    globalThis.fetch = (async (input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input.toString()
      if (url.includes('/api/jobs/market-graph')) {
        throw new Error('Network error')
      }
      return new Response(
        JSON.stringify({
          summary: { raw_crawled_jobs: 10 },
          nodes: [{ id: 'role:software', name: 'software', type: 'role', job_count: 10 }],
          edges: [],
          company_clusters: [],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }) as typeof fetch

    const res = await fetchMarketGraph()
    assert.strictEqual(res.source, 'offline')
    assert.strictEqual(res.data.nodes[0].id, 'role:software')
  } finally {
    globalThis.fetch = originalFetch
    clearMarketGraphCache()
  }
})

test('offlineSearchJobs strictly applies level, location, and role filters without silent fallback', async () => {
  const originalFetch = globalThis.fetch
  clearOfflineJobsCache()
  try {
    globalThis.fetch = (async () =>
      new Response(
        JSON.stringify([
          {
            id: 'ai-senior-hcm',
            title: 'Senior AI Engineer',
            company_name: 'Bosch',
            locations: ['Hồ Chí Minh'],
            skills: ['Python', 'PyTorch', 'Machine Learning'],
            job_level: 'Senior',
            description_text: 'Deep learning and AI systems',
          },
          {
            id: 'data-fresher-hn',
            title: 'Data Analyst',
            company_name: 'VinUni',
            locations: ['Hà Nội'],
            skills: ['SQL', 'Python'],
            job_level: 'Mới Tốt Nghiệp',
            description_text: 'Data analysis and SQL reporting',
          },
          {
            id: 'sw-intern-hcm',
            title: 'Software Engineer Intern',
            company_name: 'FPT Software',
            locations: ['Hồ Chí Minh'],
            skills: ['Java', 'Spring Boot'],
            job_level: null,
            description_text: 'Backend Java internship',
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )) as typeof fetch

    const fresher = await offlineSearchJobs({ skills: [], level: 'Fresher' })
    assert.deepStrictEqual(
      fresher.jobs.map((j) => j.job_id),
      ['data-fresher-hn'],
    )

    const entry = await offlineSearchJobs({ skills: [], level: 'Entry' })
    assert.deepStrictEqual(
      entry.jobs.map((j) => j.job_id),
      ['sw-intern-hcm'],
    )

    const noMatchLoc = await offlineSearchJobs({ skills: [], locations: ['Đà Nẵng'] })
    assert.strictEqual(noMatchLoc.jobs.length, 0)

    const noMatchCombo = await offlineSearchJobs({
      skills: [],
      role: 'ai',
      level: 'Entry',
      locations: ['Hồ Chí Minh'],
    })
    assert.strictEqual(noMatchCombo.jobs.length, 0)
  } finally {
    globalThis.fetch = originalFetch
    clearOfflineJobsCache()
  }
})
