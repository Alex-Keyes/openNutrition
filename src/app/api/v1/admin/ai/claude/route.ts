import { z } from 'zod'
import { connectClaude, disconnectClaude } from '@/modules/ai/claude'
import { publicAiConfig } from '@/modules/ai/settings'
import { withUser } from '@/server/api'
import { body, HttpError, json, route } from '@/server/http'
import type { User } from '@/server/session'

const admin = (u: User) => {
  if (u.role !== 'admin') throw new HttpError(403, 'forbidden', 'Only the admin can change this')
}

/**
 * The token from `claude setup-token`. Write-only: it goes into a 0600 file on the server and
 * no response ever contains it, only "connected, added on, label".
 */
export const PUT = route(async (req) => {
  const { db, user } = await withUser(req)
  admin(user)
  const input = await body(req, z.object({ token: z.string().max(600), label: z.string().trim().max(60).nullable().default(null) }))
  await connectClaude(input.token, input.label)
  return json(await publicAiConfig(db))
})

/** Disconnect: the token file is deleted, and with it the binding to an account. */
export const DELETE = route(async (req) => {
  const { db, user } = await withUser(req)
  admin(user)
  await disconnectClaude()
  return json(await publicAiConfig(db))
})
