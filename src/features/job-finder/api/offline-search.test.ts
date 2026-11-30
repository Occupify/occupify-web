import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import { extractSkillsFromText } from './cv-parser.ts'

describe('Job Finder Domain Tests', () => {
  test('extractSkillsFromText correctly identifies core and aliased skills', () => {
    const sampleText =
      'Tôi có kinh nghiệm 3 năm làm việc với ReactJS, NextJS, TypeScript và Python, FastAPI.'
    const skills = extractSkillsFromText(sampleText, ['Python', 'React', 'TypeScript', 'FastAPI'])

    assert.ok(skills.includes('react'))
    assert.ok(skills.includes('next.js'))
    assert.ok(skills.includes('TypeScript'))
    assert.ok(skills.includes('Python'))
    assert.ok(skills.includes('FastAPI'))
  })
})
