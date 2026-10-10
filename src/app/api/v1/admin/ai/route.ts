import { aiConfigSchema, publicAiConfig, resetAiConfig, saveAiConfig } from '@/modules/ai/settings'
import { withUser } from '@/server/api'
import { body, HttpError, json, route } from '@/server/http'
import type { User } from '@/server/session'

const admin = (u: User) => {
  if (u.role !== 'admin') throw new HttpError(403, 'forbidden', 'Only the admin can change this')
}

export const GET = route(async (req) => {
  const { db, user } = await withUser(req)
  admin(user)
  return json(await publicAiConfig(db))
})

export const PUT = route(async (req) => {
  const { db, user } = await withUser(req)
  admin(user)
  return json(await saveAiConfig(db, await body(req, aiConfigSchema)))
})

export const DELETE = route(async (req) => {
  const { db, user } = await withUser(req)
  admin(user)
  return json(await resetAiConfig(db))
})
