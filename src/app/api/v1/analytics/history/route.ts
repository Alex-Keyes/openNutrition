import { history, parseRange } from '@/modules/analytics/service'
import { syncIfStale } from '@/modules/integration/opengym'
import { withUser } from '@/server/api'
import { json, route } from '@/server/http'

export const GET = route(async (req) => {
  const { db, user } = await withUser(req)
  const { from, to } = parseRange(new URL(req.url).searchParams)
  // linked openGym weigh-ins are refreshed when the charts are opened (at most every few hours)
  await syncIfStale(db, user.id)
  return json(await history(db, user, from, to))
})
