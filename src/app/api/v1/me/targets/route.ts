import { setTargets, targetHistory, targetsOn, targetsSchema } from '@/modules/account/service'
import { withUser } from '@/server/api'
import { body, json, route } from '@/server/http'

export const GET = route(async (req) => {
  const { db, user } = await withUser(req)
  const history = await targetHistory(db, user.id)
  const today = new URL(req.url).searchParams.get('date') ?? new Date().toISOString().slice(0, 10)
  return json({ current: targetsOn(history, today), history })
})

export const PUT = route(async (req) => {
  const { db, user } = await withUser(req)
  return json({ target: await setTargets(db, user.id, await body(req, targetsSchema)) })
})
