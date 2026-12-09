import { test } from 'node:test'
import assert from 'node:assert'
import type { JobMatchItem } from '../types/index.ts'
import { filterRankedJobs } from './job-filter.ts'

const SAMPLE_RANKED: JobMatchItem[] = [
  {
    job_id: 'j1',
    title: 'AI Engineer Trainee',
    company: 'VinUni',
    locations: 'Hà Nội, Gia Lâm',
    job_level: 'Entry',
    role_category: 'ai',
    required_skills: 'Python, PyTorch',
    salary_raw: 'Thương lượng',
    experience: '0 năm',
    similarity: 0.92,
    rank: 1,
  },
  {
    job_id: 'j2',
    title: 'Senior Full-Stack Developer',
    company: 'PCM',
    locations: 'Ho Chi Minh City, District 1',
    job_level: 'Senior',
    role_category: 'software',
    required_skills: 'React, Java',
    salary_raw: 'Thương lượng',
    experience: '4 năm',
    similarity: 0.88,
    rank: 2,
  },
  {
    job_id: 'j3',
    title: 'Data Analyst (Mới tốt nghiệp)',
    company: 'Viettel',
    locations: 'TP.HCM',
    job_level: 'Mới Tốt Nghiệp',
    role_category: 'data',
    required_skills: 'SQL, Python',
    salary_raw: 'Thương lượng',
    experience: 'Không yêu cầu',
    similarity: 0.84,
    rank: 3,
  },
]

test('filterRankedJobs preserves original order when no filters are active', () => {
  const result = filterRankedJobs(SAMPLE_RANKED, { role: '', level: '', location: '' })
  assert.deepStrictEqual(
    result.map((j) => j.job_id),
    ['j1', 'j2', 'j3'],
  )
})

test('filterRankedJobs filters by role, level, and accent-insensitive location within ranked pool', () => {
  const hcm = filterRankedJobs(SAMPLE_RANKED, { role: '', level: '', location: 'Hồ Chí Minh' })
  assert.deepStrictEqual(
    hcm.map((j) => j.job_id),
    ['j2', 'j3'],
  )

  const entry = filterRankedJobs(SAMPLE_RANKED, { role: '', level: 'Entry', location: '' })
  assert.deepStrictEqual(
    entry.map((j) => j.job_id),
    ['j1'],
  )

  const fresher = filterRankedJobs(SAMPLE_RANKED, { role: '', level: 'Fresher', location: '' })
  assert.deepStrictEqual(
    fresher.map((j) => j.job_id),
    ['j3'],
  )

  const aiHcm = filterRankedJobs(SAMPLE_RANKED, {
    role: 'ai',
    level: '',
    location: 'Hồ Chí Minh',
  })
  assert.strictEqual(aiHcm.length, 0)
})
