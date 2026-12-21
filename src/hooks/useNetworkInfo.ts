import { queryOptions, useQuery } from '@tanstack/react-query'
import { ledger } from '@/lib/ledger'
import { NETWORK_INFO_KEY } from '@/lib/network'

/**
 * The node's constants, network name included — one definition, because the
 * gate, the header and the account guard all read the same answer and must
 * never disagree about which network this is.
 *
 * Fixed for the life of a node, so never stale. The one exception is the event
 * socket, which asks again on every connect: the node on the port may have
 * been swapped while the page stayed open (see useNodeSocket).
 */
export const fetchNetworkInfo = () => ledger.network.getNetworkInfo()

export const networkInfoQuery = queryOptions({
  queryKey: NETWORK_INFO_KEY,
  queryFn: fetchNetworkInfo,
  staleTime: Infinity,
  retry: false,
})

export function useNetworkInfo() {
  return useQuery(networkInfoQuery)
}
