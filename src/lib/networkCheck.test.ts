import { describe, expect, it } from 'vitest'
import { QueryClient } from '@tanstack/react-query'
import { MOCK_NETWORK_NAME, NETWORK_INFO_KEY, networkGate } from './network'
import { recheckNetwork } from './networkCheck'

const mock = { networkName: MOCK_NETWORK_NAME }
const testnet = { networkName: 'Signum-TESTNET' }

/** A client that already knows the node as the mock chain, as after a normal start. */
const knownMock = () => {
  const client = new QueryClient()
  client.setQueryData(NETWORK_INFO_KEY, mock)
  return client
}

describe('recheckNetwork', () => {
  it('confirms a node that still answers as the mock chain', async () => {
    expect(await recheckNetwork(knownMock(), async () => mock)).toBe('mock')
  })

  it('replaces a known mock answer with a foreign one, so the gate takes over', async () => {
    const client = knownMock()
    expect(await recheckNetwork(client, async () => testnet)).toBe('foreign')
    expect(networkGate(client.getQueryData(NETWORK_INFO_KEY))).toBe('foreign')
  })

  it('keeps the known answer when the node does not answer, so a restart leaves the app mounted', async () => {
    const client = knownMock()
    const failing = async (): Promise<typeof mock> => {
      throw new Error('connection refused')
    }
    expect(await recheckNetwork(client, failing)).toBe('waiting')
    expect(networkGate(client.getQueryData(NETWORK_INFO_KEY))).toBe('mock')
  })
})
