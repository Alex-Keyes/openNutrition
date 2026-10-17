import { z } from 'zod'
import { importRecipeFromUrl } from '@/modules/recipes/service'
import { withUser } from '@/server/api'
import { body, json, limit, route } from '@/server/http'
import { LIMITS } from '@/server/ratelimit'

/** A recipe link in, a draft out (nothing saved): ingredients matched to foods where we can. */
export const POST = route(async (req) => {
  const { db, user } = await withUser(req)
  limit('recipe-import', user.id, LIMITS.externalSearch)
  const { url } = await body(req, z.object({ url: z.string().trim().min(8).max(2000) }))
  return json(await importRecipeFromUrl(db, user.id, url))
})
