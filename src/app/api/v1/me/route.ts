import { deleteAccount, updateMe, updateMeSchema } from '@/modules/account/service'
import { withUser } from '@/server/api'
import { config } from '@/server/config'
import { body, json, route } from '@/server/http'
import { clearSessionCookie, publicUser } from '@/server/session'
import { z } from 'zod'

export const GET = route(async (req) => {
  const { user } = await withUser(req)
  return json({ user: publicUser(user) })
})

export const PATCH = route(async (req) => {
  const { db, user } = await withUser(req)
  const input = await body(req, updateMeSchema)
  return json({ user: publicUser(await updateMe(db, user, input)) })
})

export const DELETE = route(async (req) => {
  const { db, user } = await withUser(req)
  const { password } = await body(req, z.object({ password: z.string().max(256) }))
  await deleteAccount(db, user, password, config().UPLOAD_DIR)
  return json({ ok: true }, { headers: { 'set-cookie': clearSessionCookie() } })
})
