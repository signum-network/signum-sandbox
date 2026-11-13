import { useEffect, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { acceptsEvents, isRefetchTrigger, parseEvent, type SocketTrust } from '@/lib/socketEvents'
import { recheckNetwork } from '@/lib/networkCheck'
import { fetchNetworkInfo } from './useNetworkInfo'
import { coalesce } from '@/lib/coalesce'
import { STALE_ON_BLOCK, STALE_ON_PENDING } from '@/lib/queryKeys'

/**
 * SIP-50 event socket.
 *
 * The node exposes /events on its dedicated WebSocket port (6877 here) and, as
 * a side effect of both connectors sharing one servlet context, on the API port
 * as well - verified against v3.9.11: both deliver byte-identical events. We
 * follow the page origin, exactly as the API client does, so both take the same
 * route: same-origin in production, through the Vite proxy in development.
 *
 * No subscription message is needed; events arrive on connect.
 */
export function useNodeSocket() {
  const [connected, setConnected] = useState(false)
  const queryClient = useQueryClient()
  const retry = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    let socket: WebSocket | undefined
    let disposed = false
    // One refetch per query at a time; events in between fold into one more.
    // cancelRefetch: false keeps a refetch started elsewhere instead of
    // abandoning it, since the node would build the abandoned one anyway.
    const refresh = coalesce((key) =>
      queryClient.invalidateQueries({ queryKey: [key] }, { cancelRefetch: false }),
    )

    const open = () => {
      if (disposed) return
      const scheme = window.location.protocol === 'https:' ? 'wss' : 'ws'
      socket = new WebSocket(`${scheme}://${window.location.host}/events`)
      // Per socket, so a reconnect starts out untrusted again.
      let trust: SocketTrust = 'checking'
      let opened = false
      socket.onopen = () => {
        opened = true
        setConnected(true)
        // Asked on every open, not only the first: the node on the port can be
        // swapped while the page stays open, and networkInfo is otherwise never
        // refetched. The answer lands in the shared cache, so on a foreign node
        // NetworkGate unmounts the app and this socket closes with it.
        void recheckNetwork(queryClient, fetchNetworkInfo).then((gate) => {
          trust = gate === 'mock' ? 'trusted' : 'refused'
          // No answer is not a foreign answer. Kept open, the socket would
          // stay deaf while `connected` turns polling off, and the page would
          // go stale in silence. Closing it reconnects and asks again.
          if (gate === 'waiting') socket?.close()
        })
      }
      socket.onmessage = (event) => {
        if (!acceptsEvents(trust)) return
        const name = parseEvent(String(event.data))
        if (!isRefetchTrigger(name)) return
        for (const key of STALE_ON_PENDING) refresh(key)
        // A pending transaction changes only the pool; everything else is
        // confirmed state and waits for a block.
        if (name === 'BLOCK_PUSHED') {
          for (const key of STALE_ON_BLOCK) refresh(key)
        }
      }
      socket.onclose = () => {
        setConnected(false)
        // A socket that never opened means the pages are polling the node
        // instead, and polling asks no questions. Without this, a foreign node
        // with its event socket turned off would be polled for as long as the
        // tab stays open; with it, the gate sees it on the next retry.
        if (!opened && !disposed) void recheckNetwork(queryClient, fetchNetworkInfo)
        if (!disposed) retry.current = setTimeout(open, 3000)
      }
      socket.onerror = () => socket?.close()
    }

    open()
    return () => {
      disposed = true
      if (retry.current) clearTimeout(retry.current)
      socket?.close()
    }
  }, [queryClient])

  return { connected }
}
