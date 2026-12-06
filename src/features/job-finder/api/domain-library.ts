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
    keywords: [
      'java',
      'javascript',
      'typescript',
      'react',
      'next.js',
      'vue.js',
      'angular',
      'node.js',
      'fastapi',
      'django',
      'flask',
      'spring boot',
      'spring core',
      '.net',
      'c#',
      'c++',
      'golang',
      'php',
      'laravel',
      'flutter',
      'react native',
      'ios',
      'android',
      'swift',
      'kotlin',
      'sql',
      'postgresql',
      'mysql',
      'mongodb',
      'redis',
      'oracle',
      'sql server',
      'rest api',
      'microservices',
      'software architecture',
      'software testing',
      'test automation',
      'automation test',
      'qa qc',
      'quality assurance',
      'selenium',
      'playwright',
      'cypress',
      'embedded systems',
      'git',
      'oop',
      'ui/ux',
      'figma',
      'blockchain',
      'web3',
      'salesforce',
    ],
  },
  {
    id: 'devops_cloud',
    label: 'Cloud, DevOps & Security',
    shortLabel: 'Cloud & Security',
    description: 'AWS, Azure, GCP, Docker, Kubernetes, CI/CD, Infra, DevSecOps & Cybersecurity',
    color: '#0F766E',
    bgTint: '#CCFBF1',
    mappedRoles: ['devops_cloud'],
    keywords: [
      'aws',
      'azure',
      'google cloud platform',
      'cloud computing',
      'devops',
      'devsecops',
      'docker',
      'kubernetes',
      'terraform',
      'ci/cd',
      'gitlab ci',
      'jenkins',
      'linux',
      'system administration',
      'network administration',
      'networking',
      'it support',
      'it infrastructure',
      'vmware',
      'windows server',
      'powershell',
      'cybersecurity',
      'information security',
      'network security',
      'cloud security',
      'application security',
      'security',
      'infosec',
      'pentest',
      'penetration testing',
      'soc',
      'siem',
      'owasp',
      'iso 27001',
      'firewall',
      'incident response',
      'vulnerability',
      'cryptography',
      'iam',
      'zero trust',
      'an ninh mạng',
      'bảo mật',
    ],
  },
  {
    id: 'ai',
    label: 'AI & Data',
    shortLabel: 'AI & Data',
    description: 'Python, AI, Machine Learning, LLM, Data Analysis, BI & Data Engineering',
    color: '#7C3AED',
    bgTint: '#F3EEFF',
    mappedRoles: ['ai', 'data'],
    keywords: [
      'python',
      'artificial intelligence',
      'machine learning',
      'deep learning',
      'generative ai',
      'agentic ai',
      'llm',
      'nlp',
      'computer vision',
      'pytorch',
      'tensorflow',
      'keras',
      'scikit-learn',
      'mlops',
      'ai/ml',
      'data science',
      'data analysis',
      'data engineering',
      'data management',
      'data modeling',
      'data warehousing',
      'big data',
      'apache spark',
      'databricks',
      'apache airflow',
      'etl',
      'power bi',
      'tableau',
      'business intelligence',
      'pandas',
      'numpy',
      'hadoop',
      'kafka',
    ],
  },
  {
    id: 'management',
    label: 'Management & BA',
    shortLabel: 'Management',
    description: 'Project Management, Product Management, BA, Scrum, Agile & Leadership',
    color: '#B45309',
    bgTint: '#FFF4D6',
    mappedRoles: ['project'],
    keywords: [
      'project management',
      'product management',
      'product owner',
      'business analysis',
      'business analyst',
      'scrum',
      'agile',
      'stakeholder management',
      'team management',
      'risk management',
      'leadership',
      'pmp',
      'jira',
      'erp',
      'sap',
      'crm',
    ],
  },
]

export const DOMAIN_META: Record<DomainId, DomainDefinition> = JOB_DOMAINS.reduce(
  (acc, domain) => {
    acc[domain.id] = domain
    return acc
  },
  {} as Record<DomainId, DomainDefinition>,
)

const DOMAIN_PRIORITY_FOR_KEYWORDS: DomainId[] = ['devops_cloud', 'management', 'ai', 'software']

function matchesAnyKeyword(text: string, keywords: string[]): boolean {
  const normalized = text.trim().toLowerCase()
  if (!normalized) return false
  for (const kw of keywords) {
    if (normalized === kw || normalized.includes(kw)) {
      return true
    }
  }
  return false
}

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

export function classifyNodeDomain(node: GraphNode): DomainId {
  if (node.type === 'role') {
    return mapRoleToDomain(node.name)
  }

  if (node.type === 'skill') {
    for (const domainId of DOMAIN_PRIORITY_FOR_KEYWORDS) {
      if (matchesAnyKeyword(node.name, DOMAIN_META[domainId].keywords)) {
        return domainId
      }
    }
    return mapRoleToDomain(node.dominant_role)
  }

  return mapRoleToDomain(node.dominant_role)
}
