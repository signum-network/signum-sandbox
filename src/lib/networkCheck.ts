import type { QueryClient } from '@tanstack/react-query'
import { NETWORK_INFO_KEY, networkGate, type NetworkGate } from './network'

/**
 * Asks the node again which network it is, past the usual `staleTime:
 * Infinity`, and writes the answer into the shared cache, so a foreign answer
 * reaches NetworkGate and it takes over.
 *
 * No answer leaves the cache as it was: TanStack keeps the last successful data
 * when a fetch fails, so a mock node that is only restarting still counts as
 * the mock chain. That case comes back as 'waiting', so the caller can tell
 * "no answer" apart from "not the mock chain".
 */
export async function recheckNetwork(
  client: QueryClient,
  queryFn: () => Promise<{ networkName?: string }>,
): Promise<NetworkGate> {
  try {
    return networkGate(await client.fetchQuery({ queryKey: NETWORK_INFO_KEY, queryFn, staleTime: 0, retry: false }))
  } catch {
    return 'waiting'
  }
}
