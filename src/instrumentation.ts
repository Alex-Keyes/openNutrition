// Server start-up hook (Next.js): runs the water-reminder loop every five minutes in the Node
// server. It only sends to users who turned reminders on and have a device subscribed.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.NODE_ENV === 'test' || process.env.REMINDERS === 'off') return
  const g = globalThis as unknown as { __onReminders?: boolean }
  if (g.__onReminders) return
  g.__onReminders = true
  const { getDb } = await import('./db')
  const { waterTick } = await import('./modules/push/service')
  const run = async () => {
    try {
      await waterTick(await getDb())
    } catch (e) {
      console.error('water reminders:', (e as Error).message)
    }
  }
  setTimeout(run, 30_000)
  setInterval(run, 5 * 60_000)
}
