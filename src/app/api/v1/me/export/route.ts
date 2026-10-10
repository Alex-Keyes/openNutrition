import { exportUserData } from '@/modules/account/service'
import { withUser } from '@/server/api'
import { limit, route } from '@/server/http'
import { LIMITS } from '@/server/ratelimit'

export const GET = route(async (req) => {
  const { db, user } = await withUser(req)
  limit('export', user.id, LIMITS.export)
  const data = await exportUserData(db, user)
  const name = `opennutrition-export-${new Date().toISOString().slice(0, 10)}.json`
  return new Response(JSON.stringify(data, null, 2), {
    headers: { 'content-type': 'application/json; charset=utf-8', 'content-disposition': `attachment; filename="${name}"`, 'cache-control': 'no-store' },
  })
})
