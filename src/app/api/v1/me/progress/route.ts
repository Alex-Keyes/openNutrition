import { count, eq, sql } from 'drizzle-orm'
import { bodyWeights, diaryEntries, passkeys, userImports } from '@/db/schema'
import { withUser } from '@/server/api'
import { json, route } from '@/server/http'

/** What a new account has set up so far, for the "getting started" card. Counts only, cheap. */
export const GET = route(async (req) => {
  const { db, user } = await withUser(req)
  const [[e], [w], [p], [i]] = await Promise.all([
    db.select({ n: count(), days: sql<number>`count(distinct ${diaryEntries.date})::int` }).from(diaryEntries).where(eq(diaryEntries.userId, user.id)),
    db.select({ n: count() }).from(bodyWeights).where(eq(bodyWeights.userId, user.id)),
    db.select({ n: count() }).from(passkeys).where(eq(passkeys.userId, user.id)),
    db.select({ n: count() }).from(userImports).where(eq(userImports.userId, user.id)),
  ])
  const s = user.settings
  return json({
    logged: e.n > 0,
    loggedDays: e.days,
    weighedIn: w.n > 0,
    passkey: p.n > 0,
    reminder: !!(s.waterReminders?.enabled || s.supplementReminders || s.logReminder?.enabled || s.weeklySummary || s.weighInReminder?.enabled || s.proteinNudge?.enabled),
    imported: i.n > 0,
  })
})
