/**
 * The network name our mock node reports, verified against the node running
 * with `node.network = signum.net.MockNetwork`.
 */
export const MOCK_NETWORK_NAME = 'Signum-LOCAL-MOCK'

/**
 * The sandbox keeps passphrases in plain localStorage because they are worthless
 * on a mock chain. That is only true while the node actually is the mock chain,
 * so every passphrase-touching feature asks this first. An unknown network is
 * treated as foreign: the failure mode of refusing on a mock node is a confused
 * user, the failure mode of accepting on mainnet is a stolen account.
 */
export function isMockNetwork(networkName: string | undefined): boolean {
  return networkName === MOCK_NETWORK_NAME
}

/** Whether the app may run against the node: not yet known, the mock chain, or anything else. */
export type NetworkGate = 'waiting' | 'mock' | 'foreign'

/**
 * `undefined` means the node has not answered yet, not that its network is
 * unknown: the gate waits on it. An answer that names no network is foreign,
 * like any other name, for the same reason isMockNetwork refuses it.
 */
export function networkGate(answer: { networkName?: string } | undefined): NetworkGate {
  if (answer === undefined) return 'waiting'
  return isMockNetwork(answer.networkName) ? 'mock' : 'foreign'
}

/** The query key the node's constants live under, shared by the gate, the header and the socket. */
export const NETWORK_INFO_KEY = ['networkInfo'] as const
