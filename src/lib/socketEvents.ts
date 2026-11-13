/**
 * The node's SIP-50 event envelope is { e: <name>, p: <payload> }.
 * The full set of names comes from brs/web/api/ws/common/WebsocketEventNames.java.
 */
const REFETCH_ON = new Set(['BLOCK_PUSHED', 'PENDING_TRANSACTIONS_ADDED'])

export function parseEvent(raw: string): string | null {
  try {
    const parsed = JSON.parse(raw) as { e?: unknown }
    return typeof parsed.e === 'string' ? parsed.e : null
  } catch {
    return null
  }
}

/** CONNECTED and HEARTBEAT carry no new chain state, so they must not trigger a refetch. */
export function isRefetchTrigger(event: string | null): boolean {
  return event !== null && REFETCH_ON.has(event)
}

/**
 * How far a socket trusts the node it just connected to: still asking which
 * network it is, confirmed as the mock chain, or found to be something else.
 */
export type SocketTrust = 'checking' | 'trusted' | 'refused'

/**
 * Events start arriving the moment the socket opens, before anyone has asked
 * which node is on the other end. Acting on them then would send refetches to
 * whatever node took over the port, so only a confirmed mock chain counts.
 */
export function acceptsEvents(trust: SocketTrust): boolean {
  return trust === 'trusted'
}
