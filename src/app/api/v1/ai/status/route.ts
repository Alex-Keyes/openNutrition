import { aiStatus } from '@/modules/ai/service'
import { withUser } from '@/server/api'
import { json, route } from '@/server/http'

export const GET = route(async (req) => {
  const { user } = await withUser(req)
  return json(await aiStatus(user))
})
