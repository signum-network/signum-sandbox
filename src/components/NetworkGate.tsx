import type { ReactNode } from 'react'
import { useQuery } from '@tanstack/react-query'
import { networkInfoQuery } from '@/hooks/useNetworkInfo'
import { networkGate } from '@/lib/network'
import { nodeAddress } from '@/lib/ledger'
import { cn } from '@/lib/utils'
import { START_PAGE_WIDTH } from '@/components/pageShell'
import { Unreachable } from '@/components/startpage/Unreachable'
import { ForeignNode } from '@/components/ForeignNode'

/**
 * Mounts the app only once the node has said it is the local mock chain.
 *
 * Everything that talks to the node, every page, query and the event socket,
 * lives below this gate, so a node on the sandbox's port that turns out to be
 * a testnet or mainnet one gets a single getConstants and nothing else. A page
 * mounted first and refused afterwards would already have flooded it, which
 * is how issue #9 came about.
 *
 * The decision follows the last answer, not the last request: TanStack keeps
 * the data of a successful fetch when a later one fails, so a mock node that
 * restarts leaves the app mounted, and its pages show their own stale state.
 */
export function NetworkGate({ children }: { children: ReactNode }) {
  const query = useQuery({
    ...networkInfoQuery,
    // Until the node answers, keep asking, so the app appears by itself once
    // the mock node is up.
    refetchInterval: (q) => (q.state.data ? false : 3000),
  })

  switch (networkGate(query.data)) {
    case 'mock':
      return children
    case 'foreign':
      return (
        <ForeignNode
          nodeAddress={nodeAddress}
          networkName={query.data?.networkName || null}
          onRetry={() => void query.refetch()}
          retrying={query.isFetching}
        />
      )
    case 'waiting':
      // Nothing during the first request, so a fast start does not flash
      // "no node" before the app.
      if (!query.isError) return null
      return (
        <div className={cn('mx-auto p-6', START_PAGE_WIDTH)}>
          <Unreachable nodeAddress={nodeAddress} />
        </div>
      )
  }
}
