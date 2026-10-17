import { z } from 'zod'
import { matchLine, splitMeal } from '@/modules/foods/match'
import { withUser } from '@/server/api'
import { body, json, route } from '@/server/http'

/** "2 eggs, a banana and 200 g skyr" -> foods with amounts, for the person to confirm. Nothing saved. */
export const POST = route(async (req) => {
  const { db, user } = await withUser(req)
  const { text } = await body(req, z.object({ text: z.string().trim().min(2).max(1000) }))
  const items = []
  for (const line of splitMeal(text)) items.push(await matchLine(db, user.id, line, { plate: true, locale: user.locale }))
  return json({ items })
})
