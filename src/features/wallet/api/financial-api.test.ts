import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { useAuthStore } from '../../../stores/auth.ts'
import { getFinancialSummary, getFinancialTransactions } from './financial-api.ts'

const originalFetch = globalThis.fetch

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

beforeEach(() => {
  useAuthStore.setState({
    accessToken: 'test-financial-token',
    refreshToken: null,
    user: {
      id: '3562076d-1445-4ae0-98db-43336c745181',
      email: 'user@example.com',
      fullName: 'Nguyen Van A',
      role: 'USER',
      status: 'ACTIVE',
    },
    isAuthenticated: true,
  })
})

afterEach(() => {
  globalThis.fetch = originalFetch
  useAuthStore.setState({
    accessToken: null,
    refreshToken: null,
    user: null,
    isAuthenticated: false,
  })
})

test('getFinancialSummary calls GET /wallets/me/financial-summary and maps 6-month cashflow', async () => {
  let capturedUrl = ''
  globalThis.fetch = async (input) => {
    capturedUrl = String(input)
    return mockJsonResponse({
      httpStatus: 200,
      message: 'Financial summary retrieved successfully',
      data: {
        totalDeposit: 200000.0,
        totalWithdrawal: 50000.0,
        monthly: [
          { month: '2026-06', deposit: 0, withdrawal: 0 },
          { month: '2026-07', deposit: 0, withdrawal: 0 },
          { month: '2026-08', deposit: 0, withdrawal: 0 },
          { month: '2026-09', deposit: 0, withdrawal: 0 },
          { month: '2026-10', deposit: 100000, withdrawal: 0 },
          { month: '2026-11', deposit: 100000, withdrawal: 50000 },
        ],
      },
    })
  }

  const summary = await getFinancialSummary({
    fromDate: '2026-11-01',
    toDate: '2026-11-30',
  })

  const url = new URL(capturedUrl)
  assert.equal(url.pathname, '/wallets/me/financial-summary')
  assert.equal(url.searchParams.get('fromDate'), '2026-11-01')
  assert.equal(url.searchParams.get('toDate'), '2026-11-30')

  assert.equal(summary.totalDeposit, 200000)
  assert.equal(summary.totalWithdrawal, 50000)
  assert.equal(summary.netFlow, 150000)
  assert.equal(summary.monthly.length, 6)

  const latest = summary.monthly[5]
  assert.equal(latest.monthKey, '2026-11')
  assert.equal(latest.month, 'Tháng 11')
  assert.equal(latest.year, '2026')
  assert.equal(latest.inAmount, 100000)
  assert.equal(latest.outAmount, 50000)
  assert.equal(latest.netAmount, 50000)
  assert.equal(latest.inVal, 0.1)
  assert.equal(latest.outVal, 0.05)
  assert.ok(latest.formattedIn.startsWith('+'))
  assert.ok(latest.formattedOut.startsWith('-'))
  assert.ok(latest.net.startsWith('+'))
})

test('getFinancialSummary omits empty date query parameters when unfiltered', async () => {
  let capturedUrl = ''
  globalThis.fetch = async (input) => {
    capturedUrl = String(input)
    return mockJsonResponse({
      httpStatus: 200,
      message: 'OK',
      data: {
        totalDeposit: 0,
        totalWithdrawal: 0,
        monthly: [],
      },
    })
  }

  const summary = await getFinancialSummary({ fromDate: '', toDate: '' })
  const url = new URL(capturedUrl)
  assert.equal(url.pathname, '/wallets/me/financial-summary')
  assert.equal(url.search, '')
  assert.equal(summary.totalDeposit, 0)
  assert.equal(summary.totalWithdrawal, 0)
  assert.equal(summary.netFlow, 0)
})

test('getFinancialTransactions delegates to GET /wallets/me/transactions with filters and paging', async () => {
  let capturedUrl = ''
  globalThis.fetch = async (input) => {
    capturedUrl = String(input)
    return mockJsonResponse({
      httpStatus: 200,
      message: 'OK',
      data: {
        items: [
          {
            id: 'tx-fin-1',
            type: 'WITHDRAWAL',
            status: 'SUCCESS',
            amount: 50000,
            referenceCode: 'WOP-FIN-1',
            createdAt: '2026-11-15T10:00:00Z',
            simulated: true,
            direction: 'out',
            bankCode: 'VCB',
            maskedAccountNumber: '*****6789',
            accountName: 'NGUYEN VAN A',
          },
        ],
        page: 0,
        size: 10,
        totalElements: 1,
        totalPages: 1,
        last: true,
      },
    })
  }

  const page = await getFinancialTransactions({
    direction: 'out',
    status: 'SUCCESS',
    fromDate: '2026-11-01',
    toDate: '2026-11-30',
    page: 0,
    size: 10,
  })

  const url = new URL(capturedUrl)
  assert.equal(url.pathname, '/wallets/me/transactions')
  assert.equal(url.searchParams.get('direction'), 'out')
  assert.equal(url.searchParams.get('status'), 'SUCCESS')
  assert.equal(page.items.length, 1)
  assert.equal(page.items[0].code, 'WOP-FIN-1')
  assert.equal(page.items[0].direction, 'out')
  assert.equal(page.items[0].amount, 50000)
})
