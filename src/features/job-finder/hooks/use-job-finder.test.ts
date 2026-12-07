import { test } from 'node:test'
import assert from 'node:assert'
import { JOB_FINDER_QUERY_KEYS, normalizeSearchKey } from './use-job-finder.ts'

test('normalizeSearchKey sorts skills and locations deterministically', () => {
  const keyA = normalizeSearchKey({
    skills: ['React', 'Python'],
    locations: ['Hà Nội', 'Hồ Chí Minh'],
    description: '  frontend  ',
  })
  const keyB = normalizeSearchKey({
    skills: ['python', 'react'],
    locations: ['Hồ Chí Minh', 'Hà Nội'],
    description: 'frontend',
  })

  assert.deepStrictEqual(keyA, keyB)
  assert.deepStrictEqual(keyA.skills, ['python', 'react'])
})

test('JOB_FINDER_QUERY_KEYS produces stable hierarchical query keys', () => {
  assert.deepStrictEqual(JOB_FINDER_QUERY_KEYS.health(), ['job-finder', 'health'])
  assert.deepStrictEqual(JOB_FINDER_QUERY_KEYS.marketGraph(), ['job-finder', 'market-graph'])

  const searchKey = JOB_FINDER_QUERY_KEYS.search({ skills: ['Python'], role: 'ai' })
  assert.strictEqual(searchKey[0], 'job-finder')
  assert.strictEqual(searchKey[1], 'search')
  assert.strictEqual(searchKey[2].role, 'ai')
  assert.strictEqual(searchKey[2].status, 'RECRUITING')

  const allStatusKey = JOB_FINDER_QUERY_KEYS.search({
    skills: ['Python'],
    role: 'ai',
    status: 'all',
  })
  assert.strictEqual(allStatusKey[2].status, 'ALL')
  assert.notDeepStrictEqual(searchKey, allStatusKey)
})
