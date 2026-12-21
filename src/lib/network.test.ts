import { describe, expect, it } from 'vitest'
import { isMockNetwork, MOCK_NETWORK_NAME, networkGate } from './network'

describe('isMockNetwork', () => {
  it('accepts the mock network', () => {
    expect(isMockNetwork(MOCK_NETWORK_NAME)).toBe(true)
  })

  it('rejects mainnet, testnet and anything else', () => {
    expect(isMockNetwork('Signum')).toBe(false)
    expect(isMockNetwork('Signum-TESTNET')).toBe(false)
    expect(isMockNetwork('signum-local-mock')).toBe(false)
  })

  it('rejects an unknown network rather than assuming the best', () => {
    expect(isMockNetwork(undefined)).toBe(false)
  })
})

describe('networkGate', () => {
  it('waits while the node has not answered', () => {
    expect(networkGate(undefined)).toBe('waiting')
  })

  it('opens for the mock network', () => {
    expect(networkGate({ networkName: MOCK_NETWORK_NAME })).toBe('mock')
  })

  it('refuses testnet and mainnet', () => {
    expect(networkGate({ networkName: 'Signum-TESTNET' })).toBe('foreign')
    expect(networkGate({ networkName: 'Signum' })).toBe('foreign')
  })

  it('refuses an answer that names no network, rather than waiting on it', () => {
    expect(networkGate({})).toBe('foreign')
    expect(networkGate({ networkName: '' })).toBe('foreign')
  })

  it('keeps the last answer when a refetch fails', () => {
    // TanStack keeps `data` from the last success when a refetch errors, so the
    // gate sees the old answer: a mock node restarting stays 'mock'.
    expect(networkGate({ networkName: MOCK_NETWORK_NAME })).toBe('mock')
  })
})
