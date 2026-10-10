import { foodDto, getFood } from '@/modules/foods/service'
import { withUser, type Params } from '@/server/api'
import { json, route } from '@/server/http'

export const GET = route<Params<{ id: string }>>(async (req, { params }) => {
  const { db, user } = await withUser(req)
  const { id } = await params
  return json({ food: foodDto(await getFood(db, user.id, id)) })
})
