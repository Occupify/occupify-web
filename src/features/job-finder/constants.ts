import type { JobLevel, RoleCategory } from './types/search'

export const ROLE_META: Record<
  RoleCategory,
  { label: string; shortLabel: string; description: string }
> = {
  software: {
    label: 'Phát triển Phần mềm (Software)',
    shortLabel: 'Software',
    description: 'Backend, Frontend, Full-stack, Mobile, Kiến trúc ứng dụng & QA/QC',
  },
  data: {
    label: 'Dữ liệu & Phân tích (Data)',
    shortLabel: 'Data',
    description: 'Data Engineer, Data Analyst, BI, Data Architect, ETL/ELT & Big Data',
  },
  ai: {
    label: 'Trí tuệ Nhân tạo (AI / ML)',
    shortLabel: 'AI / ML',
    description: 'Machine Learning, Deep Learning, NLP, Computer Vision, LLM & Generative AI',
  },
  devops_cloud: {
    label: 'DevOps, Cloud & Hạ tầng',
    shortLabel: 'DevOps & Cloud',
    description: 'Cloud Computing, Kubernetes, CI/CD, SRE, Bảo mật & Quản trị hệ thống',
  },
  project: {
    label: 'Quản lý Dự án & BA (Project)',
    shortLabel: 'Project & BA',
    description: 'IT Business Analyst, Product Owner, Project Manager & Scrum Master',
  },
}

export const ROLE_OPTIONS: Array<{ value: '' | RoleCategory; label: string }> = [
  { value: '', label: 'Tất cả nhóm vai trò' },
  { value: 'software', label: 'Software Engineering' },
  { value: 'data', label: 'Data & Analytics' },
  { value: 'ai', label: 'AI & Machine Learning' },
  { value: 'devops_cloud', label: 'DevOps & Cloud' },
  { value: 'project', label: 'Project / BA / PM' },
]

export const LEVEL_OPTIONS: Array<{ value: '' | JobLevel; label: string }> = [
  { value: '', label: 'Tất cả cấp bậc' },
  { value: 'Intern', label: 'Intern' },
  { value: 'Fresher', label: 'Fresher' },
  { value: 'Junior', label: 'Junior' },
  { value: 'Middle', label: 'Middle' },
  { value: 'Senior', label: 'Senior' },
  { value: 'Lead', label: 'Lead / Principal' },
]

export const LOCATION_OPTIONS = ['Hồ Chí Minh', 'Hà Nội', 'Đà Nẵng', 'Remote'] as const

export const COMPANY_CLUSTER_META: Record<
  number,
  {
    name: string
    shortName: string
    color: string
    bgTint: string
    description: string
  }
> = {
  3: {
    name: 'Ngân hàng & Chuyển đổi Dữ liệu',
    shortName: 'Ngân hàng & Data',
    color: '#0A66C2',
    bgTint: '#EAF1FA',
    description: 'Tập trung Python, SQL, Data Analysis, Java, AI và Business Analysis.',
  },
  1: {
    name: 'Viễn thông, R&D & Hạ tầng Cloud',
    shortName: 'Viễn thông & R&D',
    color: '#2E7D32',
    bgTint: '#E5F6E8',
    description: 'Mạnh về DevOps, Cloud, AWS, Kiểm thử phần mềm, AI và hệ thống quy mô lớn.',
  },
  2: {
    name: 'Product & Enterprise SaaS',
    shortName: 'Product / SaaS',
    color: '#6D4C9E',
    bgTint: '#F2ECF9',
    description: 'Ưu tiên AI, Java, Python, REST API, AWS và quy trình phát triển sản phẩm.',
  },
  0: {
    name: 'Full-stack Web & Offshore',
    shortName: 'Full-stack Web',
    color: '#B45309',
    bgTint: '#FFF4D6',
    description: 'Chú trọng TypeScript, React, Node.js, Spring Boot, Java và SQL.',
  },
  4: {
    name: 'Nhúng, Automotive & C++',
    shortName: 'Nhúng / C++',
    color: '#9F3A46',
    bgTint: '#FBE8EA',
    description: 'Tập trung C++, Embedded Systems, Python, CI/CD, .NET và kiểm thử thiết bị.',
  },
}

export const COMPANY_CLUSTER_ORDER = [3, 1, 2, 0, 4] as const

export function formatRoleLabel(role?: string | null): string {
  if (!role) return 'Chưa phân loại'
  const key = role.toLowerCase() as RoleCategory
  return ROLE_META[key]?.shortLabel ?? role
}

export const POPULAR_IT_SKILLS: string[] = [
  'Python',
  'Java',
  'JavaScript',
  'TypeScript',
  'React',
  'Node.js',
  'SQL',
  'PostgreSQL',
  'MySQL',
  'AWS',
  'Docker',
  'Kubernetes',
  'Linux',
  'Git',
  'Spring Boot',
  'FastAPI',
  'PyTorch',
  'TensorFlow',
  'Machine Learning',
  'Deep Learning',
  'NLP',
  'Computer Vision',
  'Generative AI',
  'LLM',
  'Agentic AI',
  'Apache Spark',
  'Kafka',
  'CI/CD',
  'Terraform',
  'Azure',
  'GCP',
  'Golang',
  'C++',
  'C#',
  '.NET',
  'PHP',
  'Vue.js',
  'Next.js',
  'Angular',
  'Redis',
  'MongoDB',
  'GraphQL',
  'Microservices',
  'Data Warehousing',
  'ETL',
  'Business Analysis',
  'Scrum',
  'Agile',
  'QA',
  'Testing',
]
