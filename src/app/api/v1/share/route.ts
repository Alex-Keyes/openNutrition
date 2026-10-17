import { parseRange } from '@/modules/analytics/service'
import { coachView } from '@/modules/integration/service'
import { withUser } from '@/server/api'
import { json, route } from '@/server/http'

/** The coach's read-only view behind a share link (bearer token with coach:read). */
export const GET = route(async (req) => {
  const { db, user } = await withUser(req, 'coach:read')
  const { from, to } = parseRange(new URL(req.url).searchParams)
  return json(await coachView(db, user, from, to))
})
