import type { DomainDefinition, DomainId, GraphNode } from '../types/index.ts'

export const JOB_DOMAINS: DomainDefinition[] = [
  {
    id: 'software',
    label: 'Software Engineering',
    shortLabel: 'Software',
    description: 'Backend, Frontend, Mobile, Database, QA/Testing & Embedded',
    color: '#0A66C2',
    bgTint: '#EAF1FA',
    mappedRoles: ['software'],
  },
  {
    id: 'devops_cloud',
    label: 'Cloud, DevOps & Security',
    shortLabel: 'Cloud & Security',
    description: 'AWS, Azure, GCP, Docker, Kubernetes, CI/CD, Infra, DevSecOps & Cybersecurity',
    color: '#0F766E',
    bgTint: '#CCFBF1',
    mappedRoles: ['devops_cloud'],
  },
  {
    id: 'ai',
    label: 'AI & Data',
    shortLabel: 'AI & Data',
    description: 'Python, AI, Machine Learning, LLM, Data Analysis, BI & Data Engineering',
    color: '#7C3AED',
    bgTint: '#F3EEFF',
    mappedRoles: ['ai', 'data'],
  },
  {
    id: 'management',
    label: 'Management & BA',
    shortLabel: 'Management',
    description: 'Project Management, Product Management, BA, Scrum, Agile & Leadership',
    color: '#B45309',
    bgTint: '#FFF4D6',
    mappedRoles: ['project'],
  },
]

export const DOMAIN_META: Record<DomainId, DomainDefinition> = JOB_DOMAINS.reduce(
  (acc, domain) => {
    acc[domain.id] = domain
    return acc
  },
  {} as Record<DomainId, DomainDefinition>,
)

const VALID_DOMAIN_IDS = new Set<string>(JOB_DOMAINS.map((d) => d.id))

export function mapRoleToDomain(role?: string | null): DomainId {
  if (!role) return 'software'
  const low = role.toLowerCase()
  for (const domain of JOB_DOMAINS) {
    if (domain.mappedRoles.includes(low)) {
      return domain.id
    }
  }
  return 'software'
}

/**
 * Returns the TextInit-GNN (LightGCN 64-d + BGE-M3 prototype) domain exported directly
 * in `vn_market_graph.json`, falling back to `dominant_role` if absent.
 */
export function classifyNodeDomain(node: GraphNode): DomainId {
  if (node.domain && VALID_DOMAIN_IDS.has(node.domain)) {
    return node.domain
  }
  if (node.type === 'role') {
    return mapRoleToDomain(node.name)
  }
  return mapRoleToDomain(node.dominant_role)
}
