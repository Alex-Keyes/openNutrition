import { ollamaModels } from '@/modules/ai/settings'
import { withUser } from '@/server/api'
import { HttpError, json, route } from '@/server/http'

/** The models pulled on an Ollama server, for the admin's setup form. */
export const GET = route(async (req) => {
  const { user } = await withUser(req)
  if (user.role !== 'admin') throw new HttpError(403, 'forbidden', 'Only the admin can change this')
  const url = new URL(req.url).searchParams.get('url') ?? ''
  return json(await ollamaModels(url.slice(0, 300)))
})
