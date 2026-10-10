import { addEntry, addEntrySchema, entryDto } from '@/modules/diary/service'
import { withUser } from '@/server/api'
import { body, json, route } from '@/server/http'

export const POST = route(async (req) => {
  const { db, user } = await withUser(req)
  const entry = await addEntry(db, user, await body(req, addEntrySchema))
  return json({ entry: entryDto(entry) }, { status: 201 })
})
