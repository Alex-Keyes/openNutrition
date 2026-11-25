// Bringing a history over from another app: parse, show what would happen, then write diary entries
// and weigh-ins tagged with the import, so one tap takes the whole import back out again.
import { and, desc, eq, gte, isNotNull, lte } from 'drizzle-orm'
import type { Db } from '@/db'
import { bodyWeights, diaryEntries, userImports, type FoodSnapshot } from '@/db/schema'
import { readYazio, yazioKind, type YazioFiles } from '@/lib/import/yazio'
import { translator } from '@/i18n'
import { appName, mapMeal, readExport, type FoodRow, type ImportApp, type Parsed, type WeightRow } from '@/lib/import/parse'
import { HttpError } from '@/server/http'
import type { User } from '@/server/session'

export const MAX_FILES = 6
export const MAX_FILE_BYTES = 15 * 1024 * 1024
export const MAX_ROWS = 50_000

export interface ImportFile {
  name: string
  text: string
}

function parseAll(files: ImportFile[], locale: string) {
  const parsed: (Parsed & { file: string })[] = []
  const unreadable: string[] = []
  // YAZIO (yazio-exporter's JSON files) only makes sense read together: days need products
  const yazio: YazioFiles = {}
  const yazioNames: Partial<Record<keyof YazioFiles, string>> = {}
  for (const f of files) {
    if (/^\s*[{[]/.test(f.text)) {
      let data: unknown
      try {
        data = JSON.parse(f.text)
      } catch {
        unreadable.push(f.name)
        continue
      }
      const kind = yazioKind(data)
      if (kind) {
        yazio[kind] = data
        yazioNames[kind] = f.name
      } else unreadable.push(f.name)
      continue
    }
    const p = readExport(f.text, f.name)
    if (p) parsed.push({ ...p, file: f.name })
    else unreadable.push(f.name)
  }
  if (yazio.days || yazio.weight) {
    const y = readYazio(yazio, { other: translator(locale)('import.yazioOther') })
    if (yazio.days) parsed.push({ app: 'yazio', kind: 'food', foods: y.foods, weights: [], skipped: 0, columns: ['energy', 'protein', 'carbohydrate', 'fat'], file: yazioNames.days! })
    if (yazio.weight) parsed.push({ app: 'yazio', kind: 'weight', foods: [], weights: y.weights, skipped: y.skipped, columns: [], file: yazioNames.weight! })
  } else if (yazio.products) unreadable.push(yazioNames.products!)
  const foods = parsed.flatMap((p) => p.foods)
  const weights = parsed.flatMap((p) => p.weights)
  if (foods.length + weights.length > MAX_ROWS) throw new HttpError(413, 'too_many_rows', `At most ${MAX_ROWS} rows per import`)
  const app: ImportApp = parsed.find((p) => p.kind === 'food')?.app ?? parsed[0]?.app ?? 'generic'
  return { parsed, unreadable, foods, weights, app }
}

const range = (dates: string[]) => (dates.length ? { from: dates.reduce((a, b) => (a < b ? a : b)), to: dates.reduce((a, b) => (a > b ? a : b)) } : { from: null, to: null })
const key = (date: string, name: string, energy: number | undefined) => `${date}|${name}|${Math.round(energy ?? -1)}`

/** What an import would do, without writing anything. */
export async function previewImport(db: Db, user: User, files: ImportFile[]) {
  const { parsed, unreadable, foods, weights, app } = parseAll(files, user.locale)
  const { newFoods, newWeights } = await notYetThere(db, user.id, foods, weights)
  return {
    app,
    appName: appName(app),
    files: parsed.map((p) => ({ name: p.file, app: p.app, kind: p.kind, rows: p.kind === 'food' ? p.foods.length : p.weights.length, skipped: p.skipped, columns: p.columns })),
    unreadable,
    entries: newFoods.length,
    weights: newWeights.length,
    duplicates: foods.length - newFoods.length + weights.length - newWeights.length,
    days: new Set(newFoods.map((f) => f.date)).size,
    ...range([...newFoods.map((f) => f.date), ...newWeights.map((w) => w.date)]),
    sample: newFoods.slice(0, 5).map((f) => ({ date: f.date, meal: mapMeal(f.meal, user.settings.mealSlots), name: f.name, energy: f.nutrients.energy })),
  }
}

/** Rows already imported before (same day, name and energy) and days that have a weigh-in stay out. */
async function notYetThere(db: Db, userId: string, foods: FoodRow[], weights: WeightRow[]) {
  const r = range([...foods.map((f) => f.date), ...weights.map((w) => w.date)])
  if (!r.from || !r.to) return { newFoods: foods, newWeights: weights }
  const existing = await db
    .select({ date: diaryEntries.date, name: diaryEntries.name, nutrients: diaryEntries.nutrients })
    .from(diaryEntries)
    .where(and(eq(diaryEntries.userId, userId), isNotNull(diaryEntries.importId), gte(diaryEntries.date, r.from), lte(diaryEntries.date, r.to)))
  const seen = new Set(existing.map((e) => key(e.date, e.name, e.nutrients.energy)))
  const newFoods = foods.filter((f) => {
    const k = key(f.date, f.name, f.nutrients.energy)
    if (seen.has(k)) return false
    seen.add(k)
    return true
  })
  const have = new Set((await db.select({ date: bodyWeights.date }).from(bodyWeights).where(and(eq(bodyWeights.userId, userId), gte(bodyWeights.date, r.from), lte(bodyWeights.date, r.to)))).map((w) => w.date))
  const newWeights = weights.filter((w) => {
    if (have.has(w.date)) return false
    have.add(w.date)
    return true
  })
  return { newFoods, newWeights }
}

export async function runImport(db: Db, user: User, files: ImportFile[]) {
  const { parsed, foods, weights, app } = parseAll(files, user.locale)
  if (!parsed.length) throw new HttpError(400, 'unreadable', 'None of these files looks like a food or weight export')
  const { newFoods, newWeights } = await notYetThere(db, user.id, foods, weights)
  const stats = {
    entries: newFoods.length,
    weights: newWeights.length,
    days: new Set(newFoods.map((f) => f.date)).size,
    skipped: parsed.reduce((a, p) => a + p.skipped, 0),
    duplicates: foods.length - newFoods.length + weights.length - newWeights.length,
    ...range([...newFoods.map((f) => f.date), ...newWeights.map((w) => w.date)]),
  }
  // all or nothing: a file that fails half way leaves no partial import behind
  return db.transaction(async (txRaw) => {
    const tx = txRaw as unknown as Db
    const [run] = await tx.insert(userImports).values({ userId: user.id, app, fileNames: parsed.map((p) => p.file.slice(0, 120)), stats }).returning()
    const attribution = `Imported from ${appName(app)}`
    for (let i = 0; i < newFoods.length; i += 500) {
      const chunk = newFoods.slice(i, i + 500)
      await tx.insert(diaryEntries).values(
        chunk.map((f) => {
          const snapshot: FoodSnapshot = {
            foodId: null, recipeId: null, source: `import:${app}`, sourceId: null, name: f.name, brand: null, basisUnit: 'serving', nutrients: f.nutrients, flags: {}, density: null,
            servings: [{ id: 'entry', label: f.amount ?? 'entry', quantity: 1, unit: 'serving' }], defaultServingId: 'entry', packageQuantity: null, license: null, attribution, capturedFrom: null,
          }
          return { userId: user.id, date: f.date, mealSlot: mapMeal(f.meal, user.settings.mealSlots), sourceKind: 'import' as const, name: f.name, amount: 1, unit: 'serving:entry', nutrients: f.nutrients, nutrientFlags: {}, snapshot, note: f.amount, importId: run.id }
        }),
      )
    }
    for (let i = 0; i < newWeights.length; i += 500) {
      await tx.insert(bodyWeights).values(newWeights.slice(i, i + 500).map((w) => ({ userId: user.id, date: w.date, weightKg: w.kg, importId: run.id })))
    }
    return run
  })
}

export async function listImports(db: Db, userId: string) {
  return db.select().from(userImports).where(eq(userImports.userId, userId)).orderBy(desc(userImports.createdAt)).limit(20)
}

/** Takes everything one import added back out, entries and weigh-ins alike. */
export async function undoImport(db: Db, userId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw new HttpError(404, 'not_found', 'Import not found')
  const [run] = await db.select().from(userImports).where(and(eq(userImports.id, id), eq(userImports.userId, userId))).limit(1)
  if (!run) throw new HttpError(404, 'not_found', 'Import not found')
  if (run.undoneAt) return { entries: 0, weights: 0 }
  const e = await db.delete(diaryEntries).where(and(eq(diaryEntries.userId, userId), eq(diaryEntries.importId, id))).returning({ id: diaryEntries.id })
  const w = await db.delete(bodyWeights).where(and(eq(bodyWeights.userId, userId), eq(bodyWeights.importId, id))).returning({ id: bodyWeights.id })
  await db.update(userImports).set({ undoneAt: new Date() }).where(eq(userImports.id, id))
  return { entries: e.length, weights: w.length }
}

/** Reads uploaded files from a form: size and count checked before anything is parsed. */
export async function filesFromForm(form: FormData): Promise<ImportFile[]> {
  const files = form.getAll('files').filter((f): f is File => typeof f === 'object' && 'text' in f)
  if (!files.length) throw new HttpError(400, 'no_files', 'Choose one or more CSV files')
  if (files.length > MAX_FILES) throw new HttpError(400, 'too_many_files', `At most ${MAX_FILES} files at once`)
  for (const f of files) if (f.size > MAX_FILE_BYTES) throw new HttpError(413, 'file_too_large', `${f.name} is larger than 15 MB`)
  return Promise.all(files.map(async (f) => ({ name: f.name, text: await f.text() })))
}

