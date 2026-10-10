import { sendTest } from '@/modules/push/service'
import { withUser } from '@/server/api'
import { json, route } from '@/server/http'

export const POST = route(async (req) => {
  const { db, user } = await withUser(req)
  return json({ sent: await sendTest(db, user) })
})
