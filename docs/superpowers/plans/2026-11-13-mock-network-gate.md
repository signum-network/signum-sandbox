# Mock Network Gate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The sandbox talks to a node only once it has confirmed the node is the local mock chain (`networkName === 'Signum-LOCAL-MOCK'`), and shows a blocking dialog when the node on its port is any other network.

**Architecture:** One gate at the root route mounts the app only after `getNetworkInfo` (the node's `getConstants`) answers with the mock network name. Every page, query and the event socket live below the gate, so a foreign node never receives anything but that one request. The socket checks the network again each time it (re)connects and ignores events until that check passes, which catches a node swapped on the same port without a page reload.

**Tech Stack:** React 19, TanStack Query 5, TanStack Router, i18next, Vitest (node environment, pure-logic tests only), SignumJS 3.3.4.

**Spec:** No separate spec document. This plan follows the design agreed in conversation on 2026-11-13:
- The sandbox exists only for the local mock node. The testnet flood (issue #9) happened because a testnet node ran on the sandbox's port.
- Check `networkName` from `getConstants` against `Signum-LOCAL-MOCK` and refuse every other node with a dialog.
- The check happens *before* the socket opens or any chain query runs.
- Foreign and unreachable are different cases. Unreachable keeps today's behaviour (retry, and keep the last state shown while a mock node restarts). A node that answers with a different name, or with no name, is foreign.
- Re-check on socket reconnect, because `networkInfo` has `staleTime: Infinity`.
- The dialog cannot be bypassed: no "connect anyway" button.

## Global Constraints

- The mock name is `MOCK_NETWORK_NAME` from `src/lib/network.ts`. Never repeat the literal.
- A missing or unknown `networkName` counts as foreign (`isMockNetwork(undefined) === false`, already tested).
- Every user-visible string goes through i18next. New keys go into all 11 locales (`en de es pt uk ru zh ja ko hi`), because `src/i18n/locales/locales.test.ts` requires the same key set in every locale.
- The test environment is `node` with no DOM. Logic that needs a test goes into pure functions in `src/lib/`. Components are checked by hand (Task 4).
- Keep the existing account guard in `useAccounts`/`AccountsView` as defence in depth. Do not remove it.

## Review Focus

1. **The mock node restarts while the app is open.** `networkInfo` errors after an earlier success. The app must stay mounted and the pages must show their own unreachable/stale state, with nothing unmounted and no half-written form lost. Pinned by the `networkGate` test "keeps the last answer when a refetch fails" (Task 1). It relies on TanStack keeping `data` when a refetch errors.
2. **A different node starts on the same port without a page reload.** The socket reconnects and the node sends events at once. No refetch may go out before the network check passes, and when the check fails the gate must take over. Pinned by the `acceptsEvents` tests (Task 3).
3. **Cold start with no node running.** The user sees the existing "No node at …" card, not a blank page or the foreign dialog, and the app appears by itself once the mock node is up. Covered by `networkGate(undefined) === 'waiting'` (Task 1) and the `refetchInterval` while waiting (Task 2), and checked by hand in Task 4.
4. **The node answers with `networkName` missing or empty.** This counts as foreign, not as waiting. Pinned by a `networkGate` test (Task 1).
5. **Foreign dialog, then the user switches to the mock node and clicks "Check again".** The app mounts without a reload. Checked by hand in Task 4. The button calls `refetch()` on the shared query.

---

## File Structure

| File | Responsibility |
|---|---|
| `src/lib/network.ts` (modify) | Add `NetworkGate` type and `networkGate()` |
| `src/lib/network.test.ts` (modify) | Tests for `networkGate` |
| `src/hooks/useNetworkInfo.ts` (create) | `networkInfoQuery`, the one definition of the `['networkInfo']` query, and `useNetworkInfo()` |
| `src/hooks/useNodeState.ts`, `src/hooks/useAccounts.ts` (modify) | Use `networkInfoQuery` instead of their duplicated inline queries |
| `src/components/NetworkGate.tsx` (create) | Renders children only for a mock node. Otherwise renders nothing, the unreachable card, or the foreign dialog |
| `src/components/ForeignNode.tsx` (create) | The blocking dialog |
| `src/routes/__root.tsx` (modify) | Wrap `<Outlet />` in `<NetworkGate>` |
| `src/i18n/locales/*.ts` (modify, 11 files) | `foreignNode.*` keys |
| `src/lib/socketEvents.ts` / `.test.ts` (modify) | `acceptsEvents()` |
| `src/hooks/useNodeSocket.ts` (modify) | Check the network on every open and drop events until it passes |

---

### Task 1: Shared network query and gate decision

**Files:**
- Modify: `src/lib/network.ts`, `src/lib/network.test.ts`
- Create: `src/hooks/useNetworkInfo.ts`
- Modify: `src/hooks/useNodeState.ts:26-31`, `src/hooks/useAccounts.ts:35-40`

**Interfaces:**
- Produces:
  - `export type NetworkGate = 'waiting' | 'mock' | 'foreign'` (in `src/lib/network.ts`)
  - `export function networkGate(answer: { networkName?: string } | undefined): NetworkGate`
  - `export const networkInfoQuery` (in `src/hooks/useNetworkInfo.ts`), built with TanStack's `queryOptions({ queryKey: ['networkInfo'], queryFn: () => ledger.network.getNetworkInfo(), staleTime: Infinity, retry: false })`
  - `export function useNetworkInfo()` returns `useQuery(networkInfoQuery)`

- [ ] **Step 1: Write the failing tests** in `src/lib/network.test.ts`

```ts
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
```

- [ ] **Step 2: Run the tests and check that they fail**

Run: `bunx vitest run src/lib/network.test.ts`
Expected: FAIL, `networkGate` is not exported.

- [ ] **Step 3: Implement `networkGate` in `src/lib/network.ts`** with `isMockNetwork`. Add a doc comment explaining that `undefined` means "no answer yet", not "unknown network".

- [ ] **Step 4: Run the tests and check that they pass**

Run: `bunx vitest run src/lib/network.test.ts`
Expected: PASS

- [ ] **Step 5: Create `src/hooks/useNetworkInfo.ts`** and replace the inline `['networkInfo']` queries in `useNodeState` and `useAccounts` with `useQuery(networkInfoQuery)`. Move the "fixed for the life of a node" note from `queryKeys.ts` into the doc comment here. The socket re-check in Task 3 is the one exception to that rule.

- [ ] **Step 6: Typecheck and run the full suite**

Run: `bunx tsc -b && bun run test`
Expected: no type errors, all tests pass.

- [ ] **Step 7: Commit**

```bash
git add src/lib/network.ts src/lib/network.test.ts src/hooks/useNetworkInfo.ts src/hooks/useNodeState.ts src/hooks/useAccounts.ts
git commit -m "refactor: one networkInfo query, and the decision whether the node is the mock chain"
```

---

### Task 2: Gate at the root and the foreign-node dialog

**Files:**
- Create: `src/components/NetworkGate.tsx`, `src/components/ForeignNode.tsx`
- Modify: `src/routes/__root.tsx`, `src/i18n/locales/{en,de,es,pt,uk,ru,zh,ja,ko,hi}.ts`

**Interfaces:**
- Consumes: `networkGate`, `networkInfoQuery` (Task 1); `Unreachable` from `src/components/startpage/Unreachable.tsx`; `nodeAddress` from `src/lib/ledger.ts`; `ConsoleButton` from `src/components/console/ConsoleButton`; `Card`/`CardLabel` from `src/components/ui`
- Produces:
  - `export function NetworkGate({ children }: { children: ReactNode })`
  - `export function ForeignNode({ nodeAddress, networkName, onRetry, retrying }: { nodeAddress: string; networkName: string | null; onRetry: () => void; retrying: boolean })`
  - i18n keys `foreignNode.title`, `foreignNode.description`, `foreignNode.hint`, `foreignNode.retry`

- [ ] **Step 1: Add the English keys** to `src/i18n/locales/en.ts`, next to `unreachable`:

```ts
foreignNode: {
  title: 'This is not the sandbox node',
  description: 'The node at {{host}} reports the network {{network}}. The sandbox works only with its own local mock chain, so it does not talk to this node at all.',
  hint: 'Stop the node on this port, start the sandbox with ./scripts/start.sh, then check again.',
  retry: 'Check again',
},
```

- [ ] **Step 2: Run the locale test and check that it fails**

Run: `bunx vitest run src/i18n/locales/locales.test.ts`
Expected: FAIL for all 10 other locales (missing `foreignNode.*`).

- [ ] **Step 3: Add translated `foreignNode` keys** to `de es pt uk ru zh ja ko hi`. Keep `{{host}}`, `{{network}}` and `./scripts/start.sh` verbatim. Follow each file's existing tone (for example, `de` uses "du" and keeps "Node" as the term).

- [ ] **Step 4: Run the locale test and check that it passes**

Run: `bunx vitest run src/i18n/locales/locales.test.ts`
Expected: PASS

- [ ] **Step 5: Implement `ForeignNode`.** A full-page, centred `Card` with `role="alertdialog"`, `aria-labelledby` on the title and `aria-describedby` on the description. Show the description with `host: nodeAddress` and `network: networkName ?? '—'`, then the hint, then one `ConsoleButton` labelled `foreignNode.retry`, disabled while `retrying`. No close or dismiss control.

- [ ] **Step 6: Implement `NetworkGate`.** It uses `useQuery({ ...networkInfoQuery, refetchInterval: (q) => (q.state.data ? false : 3000) })` and switches on `networkGate(query.data)`:
  - `'mock'` → `children`
  - `'foreign'` → `<ForeignNode … onRetry={() => void query.refetch()} retrying={query.isFetching} />`
  - `'waiting'` → `null` while `query.isPending && !query.isError` (no "No node" flash on a fast start). Otherwise `<Unreachable nodeAddress={nodeAddress} />` in the same wrapper `StartPage` uses (`mx-auto p-6` + `START_PAGE_WIDTH`).

  Add a doc comment saying the gate exists so that nothing below it (pages, queries, the socket) mounts against a foreign node, and point to issue #9.

- [ ] **Step 7: Wrap `<Outlet />` in `src/routes/__root.tsx`** as `<NetworkGate><Outlet /></NetworkGate>`. `StaleBanner` stays outside the gate, because it fetches `/version.json` from the sandbox, not the node.

- [ ] **Step 8: Typecheck, test, build**

Run: `bunx tsc -b && bun run test && bun run build`
Expected: all three succeed.

- [ ] **Step 9: Commit**

```bash
git add src/components/NetworkGate.tsx src/components/ForeignNode.tsx src/routes/__root.tsx src/i18n/locales
git commit -m "feat: the sandbox refuses any node that is not its local mock chain"
```

---

### Task 3: Socket re-checks the network on every connect

**Files:**
- Modify: `src/lib/socketEvents.ts`, `src/lib/socketEvents.test.ts`, `src/hooks/useNodeSocket.ts`

**Interfaces:**
- Consumes: `networkInfoQuery` (Task 1), `isMockNetwork`
- Produces: `export type SocketTrust = 'checking' | 'trusted' | 'refused'` and `export function acceptsEvents(trust: SocketTrust): boolean` in `src/lib/socketEvents.ts`

- [ ] **Step 1: Write the failing tests** in `src/lib/socketEvents.test.ts`

```ts
describe('acceptsEvents', () => {
  it('acts on events only once the node is confirmed as the mock chain', () => {
    expect(acceptsEvents('trusted')).toBe(true)
  })
  it('drops events that arrive before the check has answered', () => {
    expect(acceptsEvents('checking')).toBe(false)
  })
  it('drops events from a node that turned out to be foreign', () => {
    expect(acceptsEvents('refused')).toBe(false)
  })
})
```

- [ ] **Step 2: Run the tests and check that they fail**

Run: `bunx vitest run src/lib/socketEvents.test.ts`
Expected: FAIL, `acceptsEvents` is not exported.

- [ ] **Step 3: Implement `SocketTrust` and `acceptsEvents`** in `src/lib/socketEvents.ts`.

- [ ] **Step 4: Run the tests and check that they pass**

Run: `bunx vitest run src/lib/socketEvents.test.ts`
Expected: PASS

- [ ] **Step 5: Wire it into `useNodeSocket`.** Keep a `let trust: SocketTrust` per socket:
  - In `onopen`, set `trust = 'checking'` and then call `queryClient.fetchQuery({ ...networkInfoQuery, staleTime: 0 })`. Mock → `'trusted'`. Foreign or error → `'refused'`.
  - `fetchQuery` writes the answer into the shared cache, so on a foreign answer the gate (Task 2) unmounts the app and the socket closes through the effect cleanup.
  - In `onmessage`, return early unless `acceptsEvents(trust)`.
  - Comment why the check runs on every open and not only the first: a node on the same port can be swapped while the page stays open, and `networkInfoQuery` is otherwise never refetched.

- [ ] **Step 6: Typecheck and run the full suite**

Run: `bunx tsc -b && bun run test`
Expected: no type errors, all tests pass.

- [ ] **Step 7: Commit**

```bash
git add src/lib/socketEvents.ts src/lib/socketEvents.test.ts src/hooks/useNodeSocket.ts
git commit -m "feat: the event socket checks the node is the mock chain each time it connects"
```

---

### Task 4: Manual verification against a mock and a foreign node

No code. Each check has an observable result. Record anything that fails as a fix in the task it belongs to.

- [ ] **Step 1: Mock node.** Start the mock node with `./scripts/start.sh` and the UI with `bun run dev`, then open `http://localhost:5173`. Expected: the start page loads as before, the live feed updates on new blocks, and the console's accounts are available.
- [ ] **Step 2: Mock node restart.** Stop the node while the console is open and start it again. Expected: the app stays mounted (state and input are kept), shows its usual stale/polling state, and resumes. No foreign dialog appears.
- [ ] **Step 3: Cold start without a node.** Stop the node and reload the page. Expected: the "No node at http://localhost:6876" card. Start the node. Expected: the app appears within ~3 s without a reload.
- [ ] **Step 4: Foreign node.** Run `VITE_NODE_URL=https://europe3.testnet.signum.network bun run dev` and open the page with DevTools → Network open. Expected:
  - the foreign dialog names `Signum-TESTNET` and the node address
  - the only request to the node is one `requestType=getConstants`
  - no `/events` WebSocket and no `getBlocks`
  - "Check again" sends one more `getConstants` and the dialog stays.
- [ ] **Step 5: Node swapped on the same port.** With the app open against the mock node on 6876, stop it and start a testnet node on 6876 (the setup behind issue #9). Expected: when the socket reconnects, the foreign dialog takes over, the network tab shows at most one `getConstants` after the reconnect, and no `getBlocks`.
- [ ] **Step 6: Commit any fixes** from the steps above with the task they belong to, then run `bun run test && bun run build` one last time.
