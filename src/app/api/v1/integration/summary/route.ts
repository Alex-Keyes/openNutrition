import { parseRange } from '@/modules/analytics/service'
import { summaryV1 } from '@/modules/integration/service'
import { withUser } from '@/server/api'
import { json, route } from '@/server/http'

/** Read-only daily summary for linked apps. Requires a token with the summary:read scope (or a session). */
export const GET = route(async (req) => {
  const { db, user } = await withUser(req, 'summary:read')
  const { from, to } = parseRange(new URL(req.url).searchParams)
  return json(await summaryV1(db, user, from, to))
})
