import { testAiConfig } from '@/modules/ai/settings'
import { withUser } from '@/server/api'
import { HttpError, json, route } from '@/server/http'

export const POST = route(async (req) => {
  const { db, user } = await withUser(req)
  if (user.role !== 'admin') throw new HttpError(403, 'forbidden', 'Only the admin can change this')
  return json(await testAiConfig(db))
})
