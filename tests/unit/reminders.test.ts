import { describe, expect, it } from 'vitest'
import { isPushEndpoint, localNow, waterReminderDue } from '@/modules/push/service'

const base = { from: '09:00', to: '21:00', everyMin: 120, goalMl: 2400, lastSentMs: null, nowMs: 10_000_000 }
const at = (h: number, m = 0) => h * 60 + m

describe('water reminders', () => {
  it('reminds only when more than a glass behind the share of the goal due by now', () => {
    // at 15:00, half the window is gone: 1200 ml expected
    expect(waterReminderDue({ ...base, minutes: at(15), drankMl: 800 })).toBe(true)
    expect(waterReminderDue({ ...base, minutes: at(15), drankMl: 1000 })).toBe(false) // only 200 behind
  })
  it('stays quiet outside the window, without a goal and once the goal is reached', () => {
    expect(waterReminderDue({ ...base, minutes: at(8), drankMl: 0 })).toBe(false)
    expect(waterReminderDue({ ...base, minutes: at(22), drankMl: 0 })).toBe(false)
    expect(waterReminderDue({ ...base, minutes: at(15), drankMl: 0, goalMl: 0 })).toBe(false)
    expect(waterReminderDue({ ...base, minutes: at(20, 30), drankMl: 2400 })).toBe(false)
  })
  it('waits the chosen interval between reminders', () => {
    expect(waterReminderDue({ ...base, minutes: at(15), drankMl: 0, lastSentMs: base.nowMs - 60 * 60_000 })).toBe(false)
    expect(waterReminderDue({ ...base, minutes: at(15), drankMl: 0, lastSentMs: base.nowMs - 121 * 60_000 })).toBe(true)
  })
  it('reads local date and time in a time zone', () => {
    const d = new Date('2026-10-10T22:30:00Z')
    expect(localNow(d, 'Europe/Zurich')).toEqual({ date: '2026-10-11', minutes: 30 })
    expect(localNow(d, 'America/New_York')).toEqual({ date: '2026-10-10', minutes: 18 * 60 + 30 })
  })
})

describe('push endpoints', () => {
  it('accepts the browsers push services over https and nothing else', () => {
    expect(isPushEndpoint('https://fcm.googleapis.com/fcm/send/abc')).toBe(true)
    expect(isPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/x')).toBe(true)
    expect(isPushEndpoint('https://web.push.apple.com/QAbc')).toBe(true)
    expect(isPushEndpoint('http://fcm.googleapis.com/x')).toBe(false)
    expect(isPushEndpoint('https://10.0.0.5/x')).toBe(false)
    expect(isPushEndpoint('https://evil.example/fcm.googleapis.com')).toBe(false)
  })
})
