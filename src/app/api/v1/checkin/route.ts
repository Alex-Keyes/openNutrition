import { z } from 'zod'
import { checkInState, decideCheckIn, decideSchema } from '@/modules/checkin/service'
import { withUser } from '@/server/api'
import { body, json, route } from '@/server/http'

// the client says which day it is where the person lives; the server only checks the format
// the client says which day it is where the person lives; within a day of the server's date
const day = (req: Request, fallback?: string) => {
  const server = new Date().toISOString().slice(0, 10)
  const d = z.iso.date().catch(server).parse(new URL(req.url).searchParams.get('date') ?? fallback)
  return Math.abs(Date.parse(d) - Date.parse(server)) <= 86_400_000 * 1.5 ? d : server
}

/** The expenditure estimate, the proposal for this week and past check-ins. */
export const GET = route(async (req) => {
  const { db, user } = await withUser(req, 'summary:read')
  return json(await checkInState(db, user, day(req)))
})

/** Accept, edit or skip this week's proposal. */
export const POST = route(async (req) => {
  const { db, user } = await withUser(req)
  const input = await body(req, decideSchema.extend({ date: z.iso.date().optional() }))
  return json({ checkIn: await decideCheckIn(db, user, day(req, input.date), input) }, { status: 201 })
})
