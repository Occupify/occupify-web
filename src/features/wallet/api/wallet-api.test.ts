import test, { afterEach, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { ApiError } from '../../../types/api.ts'
import { useAuthStore } from '../../../stores/auth.ts'
import {
  getWalletErrorMessage,
  isWalletNotFoundError,
  toWalletTransaction,
} from '../types/index.ts'
import {
  createDeposit,
  createWithdrawal,
  getMyWallet,
  getWalletOperation,
  getWalletTransactions,
  pollWalletOperation,
} from './wallet-api.ts'

const originalFetch = globalThis.fetch

function mockJsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  })
}

beforeEach(() => {
  useAuthStore.setState({
    accessToken: 'test-wallet-access-token',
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

test('getMyWallet fetches GET /wallets/me with httpStatus envelope and parses balances', async () => {
  let capturedUrl = ''
  let capturedAuth = ''

  globalThis.fetch = async (input, init) => {
    capturedUrl = String(input)
    capturedAuth = (init?.headers as Record<string, string>)?.Authorization ?? ''
    return mockJsonResponse({
      httpStatus: 200,
      message: 'Wallet retrieved successfully',
      data: {
        walletId: '4ad24eef-4630-47b0-81a4-98d02ea8d823',
        userId: '3562076d-1445-4ae0-98db-43336c745181',
        userEmail: 'user@example.com',
        availableBalance: 150000.0,
        lockedBalance: 25000.0,
        withdrawalReservedBalance: 50000.0,
        currency: 'VND',
        updatedAt: '2026-11-29T12:00:00Z',
      },
    })
  }

  const wallet = await getMyWallet()
  assert.equal(new URL(capturedUrl).pathname, '/wallets/me')
  assert.equal(capturedAuth, 'Bearer test-wallet-access-token')
  assert.equal(wallet.walletId, '4ad24eef-4630-47b0-81a4-98d02ea8d823')
  assert.equal(wallet.availableBalance, 150000)
  assert.equal(wallet.lockedBalance, 25000)
  assert.equal(wallet.withdrawalReservedBalance, 50000)
  assert.equal(wallet.currency, 'VND')
})

test('createDeposit validates minimum whole VND and handles 202 Accepted PENDING response', async () => {
  await assert.rejects(() => createDeposit({ amount: 9999 }))
  await assert.rejects(() => createDeposit({ amount: 10000.5 }))

  let capturedMethod = ''
  let capturedBody: Record<string, unknown> | null = null

  globalThis.fetch = async (_input, init) => {
    capturedMethod = init?.method ?? ''
    capturedBody = JSON.parse(String(init?.body ?? '{}'))
    return mockJsonResponse(
      {
        httpStatus: 202,
        message: 'Deposit sandbox operation accepted',
        data: {
          id: '6fbbd5ef-45dc-4abe-a682-f3bc9594bf65',
          type: 'DEPOSIT',
          status: 'PENDING',
          amount: 100000.0,
          referenceCode: 'WOP-6FC4C3F0808B4BBEAE137F8AE37C0771',
          createdAt: '2026-11-29T12:00:00Z',
          simulated: true,
          direction: 'in',
          bankCode: null,
          maskedAccountNumber: null,
          accountName: null,
        },
      },
      202,
    )
  }

  const operation = await createDeposit({ amount: 100000 })
  assert.equal(capturedMethod, 'POST')
  assert.deepEqual(capturedBody, { amount: 100000 })
  assert.equal(operation.id, '6fbbd5ef-45dc-4abe-a682-f3bc9594bf65')
  assert.equal(operation.type, 'deposit')
  assert.equal(operation.rawType, 'DEPOSIT')
  assert.equal(operation.direction, 'in')
  assert.equal(operation.status, 'pending')
  assert.equal(operation.rawStatus, 'PENDING')
  assert.equal(operation.amount, 100000)
  assert.equal(operation.code, 'WOP-6FC4C3F0808B4BBEAE137F8AE37C0771')
  assert.equal(operation.simulated, true)
})

test('createWithdrawal validates payload, normalizes bankCode, and parses masked response', async () => {
  await assert.rejects(() =>
    createWithdrawal({
      amount: 49999,
      bankCode: 'VCB',
      accountNumber: '123456789',
      accountName: 'NGUYEN VAN A',
    }),
  )
  await assert.rejects(() =>
    createWithdrawal({
      amount: 50000,
      bankCode: 'VCB',
      accountNumber: '12345',
      accountName: 'NGUYEN VAN A',
    }),
  )
  await assert.rejects(() =>
    createWithdrawal({
      amount: 50000,
      bankCode: 'VCB',
      accountNumber: '123456789',
      accountName: '   ',
    }),
  )

  let capturedBody: Record<string, unknown> | null = null

  globalThis.fetch = async (_input, init) => {
    capturedBody = JSON.parse(String(init?.body ?? '{}'))
    return mockJsonResponse(
      {
        httpStatus: 202,
        message: 'Withdrawal sandbox operation accepted',
        data: {
          id: 'wd-op-1',
          type: 'WITHDRAWAL',
          status: 'PENDING',
          amount: 50000.0,
          referenceCode: 'WOP-WD123456',
          createdAt: '2026-11-29T12:00:00Z',
          simulated: true,
          direction: 'out',
          bankCode: 'VCB',
          maskedAccountNumber: '*****6789',
          accountName: 'NGUYEN VAN A',
        },
      },
      202,
    )
  }

  const operation = await createWithdrawal({
    amount: 50000,
    bankCode: ' vcb ',
    accountNumber: '123456789',
    accountName: ' NGUYEN VAN A ',
  })

  assert.deepEqual(capturedBody, {
    amount: 50000,
    bankCode: 'VCB',
    accountNumber: '123456789',
    accountName: 'NGUYEN VAN A',
  })
  assert.equal(operation.type, 'withdraw')
  assert.equal(operation.direction, 'out')
  assert.equal(operation.status, 'pending')
  assert.equal(operation.bankCode, 'VCB')
  assert.equal(operation.maskedAccountNumber, '*****6789')
  assert.equal(operation.accountName, 'NGUYEN VAN A')
  assert.ok(operation.title.includes('Vietcombank'))
  assert.ok(operation.subtitle.includes('*****6789'))
})

test('getWalletOperation and pollWalletOperation handle PENDING -> SUCCESS, FAILED, and timeout', async () => {
  let callCount = 0
  globalThis.fetch = async (input) => {
    callCount += 1
    assert.equal(new URL(String(input)).pathname, '/wallets/me/operations/op-123')
    const status = callCount >= 2 ? 'SUCCESS' : 'PENDING'
    return mockJsonResponse({
      httpStatus: 200,
      message: 'Operation retrieved',
      data: {
        id: 'op-123',
        type: 'DEPOSIT',
        status,
        amount: 100000,
        referenceCode: 'WOP-POLL-1',
        createdAt: '2026-11-29T12:00:00Z',
        simulated: true,
        direction: 'in',
        bankCode: null,
        maskedAccountNumber: null,
        accountName: null,
      },
    })
  }

  const single = await getWalletOperation('op-123')
  assert.equal(single.rawStatus, 'PENDING')

  callCount = 0
  const seenStatuses: string[] = []
  const polled = await pollWalletOperation('op-123', {
    intervalMs: 5,
    maxAttempts: 4,
    onUpdate: (op) => seenStatuses.push(op.rawStatus),
  })
  assert.equal(polled.timedOut, false)
  assert.equal(polled.operation.rawStatus, 'SUCCESS')
  assert.deepEqual(seenStatuses, ['PENDING', 'SUCCESS'])

  // Timeout case when operation stays PENDING
  globalThis.fetch = async () =>
    mockJsonResponse({
      httpStatus: 200,
      message: 'Operation retrieved',
      data: {
        id: 'op-pending',
        type: 'DEPOSIT',
        status: 'PENDING',
        amount: 100000,
        referenceCode: 'WOP-PENDING',
        createdAt: '2026-11-29T12:00:00Z',
        simulated: true,
        direction: 'in',
        bankCode: null,
        maskedAccountNumber: null,
        accountName: null,
      },
    })

  const timedOutResult = await pollWalletOperation('op-pending', {
    intervalMs: 5,
    maxAttempts: 2,
  })
  assert.equal(timedOutResult.timedOut, true)
  assert.equal(timedOutResult.operation.rawStatus, 'PENDING')
})

test('getWalletTransactions sends filters and parses nested page data.items envelope', async () => {
  let capturedUrl = ''
  globalThis.fetch = async (input) => {
    capturedUrl = String(input)
    return mockJsonResponse({
      httpStatus: 200,
      message: 'Wallet transactions retrieved successfully',
      data: {
        items: [
          {
            id: 'tx-1',
            type: 'DEPOSIT',
            status: 'SUCCESS',
            amount: 200000.0,
            referenceCode: 'WOP-AAA',
            createdAt: '2026-11-29T05:30:00Z',
            simulated: true,
            direction: 'in',
            bankCode: null,
            maskedAccountNumber: null,
            accountName: null,
          },
          {
            id: 'tx-2',
            type: 'WITHDRAWAL',
            status: 'FAILED',
            amount: 50000.0,
            referenceCode: 'WOP-BBB',
            createdAt: '2026-11-28T09:15:00Z',
            simulated: true,
            direction: 'out',
            bankCode: 'MB',
            maskedAccountNumber: '******4321',
            accountName: 'TRAN THI B',
          },
        ],
        page: 1,
        size: 10,
        totalElements: 12,
        totalPages: 2,
        last: true,
      },
    })
  }

  const page = await getWalletTransactions({
    direction: 'in',
    status: 'SUCCESS',
    fromDate: '2026-11-01',
    toDate: '2026-11-30',
    page: 1,
    size: 10,
  })

  const url = new URL(capturedUrl)
  assert.equal(url.pathname, '/wallets/me/transactions')
  assert.equal(url.searchParams.get('direction'), 'in')
  assert.equal(url.searchParams.get('status'), 'SUCCESS')
  assert.equal(url.searchParams.get('fromDate'), '2026-11-01')
  assert.equal(url.searchParams.get('toDate'), '2026-11-30')
  assert.equal(url.searchParams.get('page'), '1')
  assert.equal(url.searchParams.get('size'), '10')

  assert.equal(page.page, 1)
  assert.equal(page.size, 10)
  assert.equal(page.totalElements, 12)
  assert.equal(page.totalPages, 2)
  assert.equal(page.last, true)
  assert.equal(page.items.length, 2)
  assert.equal(page.items[0].status, 'success')
  // 05:30 UTC == 12:30 Asia/Ho_Chi_Minh
  assert.equal(page.items[0].time, '12:30')
  assert.equal(page.items[0].date, '29/11/2026')
  assert.equal(page.items[1].status, 'failed')
  assert.equal(page.items[1].bankDisplayName, 'MB Bank (MB)')
})

test('toWalletTransaction handles unknown bank codes gracefully', () => {
  const mapped = toWalletTransaction({
    id: 'tx-custom',
    type: 'WITHDRAWAL',
    status: 'SUCCESS',
    amount: 75000,
    referenceCode: 'WOP-CUSTOM',
    createdAt: '2026-11-29T10:00:00Z',
    simulated: true,
    direction: 'out',
    bankCode: 'OCB',
    maskedAccountNumber: '****9999',
    accountName: 'LE VAN C',
  })

  assert.equal(mapped.bankDisplayName, 'OCB')
  assert.equal(mapped.title, 'Rút tiền về OCB')
  assert.equal(mapped.subtitle, 'STK: ****9999 • LE VAN C')
})

test('wallet API propagates all documented Payment error codes and formats Vietnamese messages', async () => {
  const cases = [
    {
      status: 400,
      errorCode: 'WEB_400_VAL',
      message: 'Validation error: Invalid input data',
      items: {
        amount: ['must be greater than or equal to 50000'],
        accountNumber: ['must match ^\\d{6,40}$'],
      },
      expectedSubstring: 'Số tiền',
    },
    { status: 400, errorCode: 'WEB_400', message: 'Malformed JSON' },
    {
      status: 400,
      errorCode: 'PAYMENT_400_001',
      message: 'Số dư khả dụng không đủ để thực hiện giao dịch',
    },
    { status: 400, errorCode: 'PAYMENT_400_005', message: 'Invalid query range' },
    { status: 401, errorCode: 'PAYMENT_401_001', message: 'Invalid IPN signature' },
    { status: 401, errorCode: 'WEB_401', message: 'Unauthorized' },
    { status: 403, errorCode: 'PAYMENT_403_001', message: 'Missing trusted user context' },
    { status: 403, errorCode: 'WEB_403', message: 'Forbidden' },
    { status: 404, errorCode: 'PAYMENT_404_001', message: 'Wallet not found' },
    { status: 404, errorCode: 'PAYMENT_404_002', message: 'Operation not found' },
    { status: 404, errorCode: 'WEB_404', message: 'Not found' },
    { status: 503, errorCode: 'PAYMENT_503_001', message: 'SePay config incomplete' },
    { status: 500, errorCode: 'WEB_500', message: 'Unexpected server error' },
  ] as const

  for (const c of cases) {
    globalThis.fetch = async () =>
      mockJsonResponse(
        {
          httpStatus: c.status,
          errorCode: c.errorCode,
          message: c.message,
          timestamp: '2026-11-29T12:00:00Z',
          path: '/wallets/me',
          ...('items' in c ? { items: c.items } : {}),
        },
        c.status,
      )

    await assert.rejects(
      () => getMyWallet(),
      (err: unknown) => {
        assert.ok(err instanceof ApiError)
        assert.equal(err.statusCode, c.status)
        if (c.status !== 401) {
          assert.equal(err.errorCode, c.errorCode)
        }
        const message = getWalletErrorMessage(err)
        assert.ok(message.length > 0)
        if ('expectedSubstring' in c && c.expectedSubstring) {
          assert.ok(
            message.includes(c.expectedSubstring),
            `Expected "${message}" to include "${c.expectedSubstring}"`,
          )
        }
        assert.equal(isWalletNotFoundError(err), c.errorCode === 'PAYMENT_404_001')
        return true
      },
    )
  }

  globalThis.fetch = async () => {
    throw new TypeError('fetch failed')
  }
  await assert.rejects(
    () => getMyWallet(),
    (err: unknown) => {
      assert.ok(err instanceof ApiError)
      assert.equal(err.statusCode, 0)
      assert.equal(err.errorCode, 'NETWORK_ERROR')
      assert.ok(getWalletErrorMessage(err).includes('kết nối'))
      return true
    },
  )
})
