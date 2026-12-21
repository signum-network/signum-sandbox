import { describe, expect, it } from 'vitest'
import { acceptsEvents, isRefetchTrigger, parseEvent } from './socketEvents'

describe('parseEvent', () => {
  it('reads the event name out of the envelope', () => {
    expect(parseEvent('{"e":"BLOCK_PUSHED","p":{"localHeight":7}}')).toBe('BLOCK_PUSHED')
  })

  it('returns null for anything unparseable', () => {
    expect(parseEvent('not json')).toBeNull()
    expect(parseEvent('{"noEventField":1}')).toBeNull()
  })
})

describe('isRefetchTrigger', () => {
  it.each([
    ['BLOCK_PUSHED', true],
    ['PENDING_TRANSACTIONS_ADDED', true],
    ['HEARTBEAT', false],
    ['CONNECTED', false],
    [null, false],
    ['SOMETHING_NEW', false],
  ])('%s -> %s', (event, expected) => {
    expect(isRefetchTrigger(event)).toBe(expected)
  })
})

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
