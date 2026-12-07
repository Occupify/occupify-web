import { test } from 'node:test'
import assert from 'node:assert'
import { DEFAULT_GRAPH_FILTER_STATE } from '../api/constants.ts'
import { classifyNodeDomain } from '../api/domain-library.ts'
import type { MarketGraphData } from '../types/index.ts'
import {
  applyGraphFilters,
  computeMultiHopNeighborhood,
  findBestNodeIdByName,
  findCompanyNodeIdByName,
  getSkillBridges,
  indexMarketGraph,
  matchesCompanyName,
} from './graph-utils.ts'

const SAMPLE_GRAPH: MarketGraphData = {
  summary: {
    raw_crawled_jobs: 100,
    it_jobs_total: 80,
    it_jobs_clean: 75,
    headhunter_jobs_filtered: 5,
    skills_backfilled_from_title: 10,
    it_jobs_with_skills_after_clean: 70,
    it_jobs_with_skills_pct: 93.3,
    exact_jth_skill_jobs_pct: 80.0,
    num_role_nodes: 1,
    num_skill_nodes: 3,
    num_company_nodes: 1,
    num_skill_bridge_edges: 2,
    num_company_skill_edges: 1,
  },
  nodes: [
    { id: 'role:software', name: 'software', type: 'role', job_count: 60 },
    {
      id: 'skill:python',
      name: 'Python',
      type: 'skill',
      job_count: 50,
      source: 'jth_direct',
      dominant_role: 'ai',
      role_distribution: { ai: 30, software: 20 },
      role_entropy: 1.6,
      cluster: 1,
      x: 0.2,
      y: 0.3,
    },
    {
      id: 'skill:fastapi',
      name: 'FastAPI',
      type: 'skill',
      job_count: 25,
      source: 'jth_direct',
      dominant_role: 'software',
      role_distribution: { software: 25 },
      role_entropy: 0.4,
      cluster: 0,
      x: 0.3,
      y: 0.4,
    },
    {
      id: 'skill:kubernetes',
      name: 'Kubernetes',
      type: 'skill',
      job_count: 30,
      source: 'bge_m3_inductive',
      dominant_role: 'devops_cloud',
      role_distribution: { devops_cloud: 30 },
      role_entropy: 0.3,
      cluster: 1,
      x: -0.4,
      y: 0.1,
    },
    {
      id: 'company:vng',
      name: 'VNG',
      type: 'company',
      job_count: 20,
      dominant_role: 'software',
      role_distribution: { software: 20 },
      top_skills: ['Python', 'FastAPI'],
      cluster: 2,
      x: 0.25,
      y: 0.35,
    },
  ],
  edges: [
    { source: 'skill:python', target: 'skill:fastapi', type: 'gnn_skill_bridge', weight: 0.88 },
    { source: 'skill:fastapi', target: 'skill:kubernetes', type: 'gnn_skill_bridge', weight: 0.72 },
    { source: 'company:vng', target: 'skill:python', type: 'hires_skill', weight: 12 },
  ],
  company_clusters: [],
}

test('indexMarketGraph indexes nodes by type and identifies OOV skills', () => {
  const indexed = indexMarketGraph(SAMPLE_GRAPH)
  assert.strictEqual(indexed.roles.length, 1)
  assert.strictEqual(indexed.skills.length, 3)
  assert.strictEqual(indexed.companies.length, 1)
  assert.strictEqual(indexed.oovSkills.length, 1)
  assert.strictEqual(indexed.oovSkills[0].id, 'skill:kubernetes')
})

test('findBestNodeIdByName resolves exact, prefix, and substring matches', () => {
  const indexed = indexMarketGraph(SAMPLE_GRAPH)
  assert.strictEqual(findBestNodeIdByName('python', 'skill', indexed), 'skill:python')
  assert.strictEqual(findBestNodeIdByName('kuber', 'skill', indexed), 'skill:kubernetes')
  assert.strictEqual(findBestNodeIdByName('VNG', 'company', indexed), 'company:vng')
  assert.strictEqual(findBestNodeIdByName('   ', 'skill', indexed), null)
})

test('getSkillBridges returns sorted skill bridge neighbors', () => {
  const indexed = indexMarketGraph(SAMPLE_GRAPH)
  const bridges = getSkillBridges('skill:fastapi', indexed)
  assert.strictEqual(bridges.length, 2)
  assert.strictEqual(bridges[0].node.id, 'skill:python')
  assert.strictEqual(bridges[1].node.id, 'skill:kubernetes')
})

test('computeMultiHopNeighborhood expands correctly across Level 1 and Level 2', () => {
  const showTypes = { skill: true, company: false }
  const level1 = computeMultiHopNeighborhood(['skill:python'], SAMPLE_GRAPH.edges, 1, showTypes)
  assert.strictEqual(level1.get('skill:python'), 0)
  assert.strictEqual(level1.get('skill:fastapi'), 1)
  assert.strictEqual(level1.has('skill:kubernetes'), false)

  const level2 = computeMultiHopNeighborhood(['skill:python'], SAMPLE_GRAPH.edges, 2, showTypes)
  assert.strictEqual(level2.get('skill:kubernetes'), 2)
})

test('applyGraphFilters respects showTypes, domain filter, and neighborhood isolation', () => {
  // Default: skill only, no selection -> 3 skills, 0 companies
  const defaultRes = applyGraphFilters(
    SAMPLE_GRAPH.nodes,
    SAMPLE_GRAPH.edges,
    DEFAULT_GRAPH_FILTER_STATE,
    null,
  )
  assert.strictEqual(defaultRes.nodes.length, 3)
  assert.strictEqual(defaultRes.edges.length, 2)
  assert.strictEqual(defaultRes.domainCounts.ai, 1)
  assert.strictEqual(defaultRes.domainCounts.software, 1)
  assert.strictEqual(defaultRes.domainCounts.devops_cloud, 1)

  // Select skill:python at Level 1 -> isolates to python + fastapi
  const selectedRes = applyGraphFilters(
    SAMPLE_GRAPH.nodes,
    SAMPLE_GRAPH.edges,
    DEFAULT_GRAPH_FILTER_STATE,
    'skill:python',
  )
  assert.deepStrictEqual(selectedRes.nodes.map((n) => n.id).sort(), [
    'skill:fastapi',
    'skill:python',
  ])

  // Enable company -> VNG is included at depth 1 from skill:python
  const withCompany = applyGraphFilters(
    SAMPLE_GRAPH.nodes,
    SAMPLE_GRAPH.edges,
    { ...DEFAULT_GRAPH_FILTER_STATE, showTypes: { skill: true, company: true } },
    'skill:python',
  )
  assert.ok(withCompany.nodes.some((n) => n.id === 'company:vng'))
})

test('classifyNodeDomain prefers exported node.domain and falls back to dominant_role', () => {
  const withExplicitDomain = {
    ...SAMPLE_GRAPH.nodes[1],
    domain: 'devops_cloud' as const,
  }
  assert.strictEqual(classifyNodeDomain(withExplicitDomain), 'devops_cloud')
  assert.strictEqual(classifyNodeDomain(SAMPLE_GRAPH.nodes[1]), 'ai')
  assert.strictEqual(classifyNodeDomain(SAMPLE_GRAPH.nodes[2]), 'software')
  assert.strictEqual(classifyNodeDomain(SAMPLE_GRAPH.nodes[3]), 'devops_cloud')
})

test('matchesCompanyName and findCompanyNodeIdByName resolve Vietnamese company aliases', () => {
  assert.strictEqual(matchesCompanyName('NGÂN HÀNG TMCP QUÂN ĐỘI (MB)', 'MB Bank'), true)
  assert.strictEqual(matchesCompanyName('MBBANK', 'MB Bank'), true)
  assert.strictEqual(matchesCompanyName('MobiFone IT', 'MobiFone'), true)
  assert.strictEqual(matchesCompanyName('ACB - Ngân hàng TMCP Á Châu', 'ACB'), true)
  assert.strictEqual(matchesCompanyName('VNG Corporation', 'FPT Software'), false)

  const indexed = indexMarketGraph(SAMPLE_GRAPH)
  assert.strictEqual(findCompanyNodeIdByName('VNG Corporation', indexed), 'company:vng')
})

test('applyGraphFilters auto-expands hired skills when clicking a company while skill toggle is off', () => {
  const res = applyGraphFilters(
    SAMPLE_GRAPH.nodes,
    SAMPLE_GRAPH.edges,
    { ...DEFAULT_GRAPH_FILTER_STATE, showTypes: { skill: false, company: true } },
    'company:vng',
  )
  assert.deepStrictEqual(res.nodes.map((n) => n.id).sort(), ['company:vng', 'skill:python'])
  assert.strictEqual(res.edges.length, 1)
})

test('applyGraphFilters in CV focus mode respects showTypes toggles and hides unrelated nodes', () => {
  const cvFocus = new Set(['skill:python', 'company:vng'])

  // Default CV upload state: Company ON, Skill OFF -> shows only matched companies
  const companyOnly = applyGraphFilters(
    SAMPLE_GRAPH.nodes,
    SAMPLE_GRAPH.edges,
    { ...DEFAULT_GRAPH_FILTER_STATE, showTypes: { skill: false, company: true } },
    null,
    cvFocus,
  )
  assert.deepStrictEqual(
    companyOnly.nodes.map((n) => n.id),
    ['company:vng'],
  )
  assert.strictEqual(companyOnly.edges.length, 0)

  // User toggles Skill ON -> shows both matched companies and matched skills
  const bothEnabled = applyGraphFilters(
    SAMPLE_GRAPH.nodes,
    SAMPLE_GRAPH.edges,
    { ...DEFAULT_GRAPH_FILTER_STATE, showTypes: { skill: true, company: true } },
    null,
    cvFocus,
  )
  assert.deepStrictEqual(bothEnabled.nodes.map((n) => n.id).sort(), ['company:vng', 'skill:python'])
  assert.strictEqual(bothEnabled.edges.length, 1)
  assert.strictEqual(bothEnabled.hopDepths, null)
})
