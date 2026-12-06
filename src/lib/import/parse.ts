// Reading other apps' exports. Switching apps is the biggest reason people never start, so a
// MyFitnessPal, Cronometer, Lose It! or FatSecret CSV (or any CSV with a date and a calories column) becomes
// diary entries and weigh-ins here. Headers are matched loosely: the apps rename them between export
// paths and languages, and a column we do not recognise is simply left out (unknown, never zero).
import type { NutrientCode, NutrientMap } from '@/lib/nutrients/registry'
import { readFatSecret } from './fatsecret'

/** RFC 4180 CSV (also ; or tab separated), quotes and line breaks inside quotes included. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, '')
  const first = src.split(/\r?\n/, 1)[0] ?? ''
  const sep = [',', ';', '\t'].map((s) => [s, first.split(s).length] as const).sort((a, b) => b[1] - a[1])[0][0]
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === sep) {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++
      row.push(cell)
      if (row.some((x) => x.trim() !== '')) rows.push(row)
      row = []
      cell = ''
    } else cell += c
  }
  row.push(cell)
  if (row.some((x) => x.trim() !== '')) rows.push(row)
  return rows
}

export type ImportApp = 'myfitnesspal' | 'cronometer' | 'loseit' | 'fatsecret' | 'generic'

export interface FoodRow {
  date: string
  /** the other app's meal name, mapped to a slot later */
  meal: string | null
  name: string
  amount: string | null
  nutrients: NutrientMap
}
export interface WeightRow {
  date: string
  kg: number
}
export interface Parsed {
  app: ImportApp
  kind: 'food' | 'weight'
  foods: FoodRow[]
  weights: WeightRow[]
  /** rows we could not read (bad date, no numbers) */
  skipped: number
  /** recognised nutrient columns, for the preview */
  columns: NutrientCode[]
}

const norm = (h: string) => h.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%]+/g, ' ').trim()

// header (normalised) -> nutrient and the factor from the column's unit to our canonical unit
const NUTRIENT_HEADERS: [RegExp, NutrientCode, number][] = [
  [/^(calories|energy kcal|energy|kcal|kalorien|energie kcal|calories kcal)$/, 'energy', 1],
  [/^(energy kj|kj|kilojoules)$/, 'energy', 1 / 4.184],
  [/^(protein|protein g|proteins|eiweiss|eiweiss g)$/, 'protein', 1],
  [/^(carbohydrates|carbohydrates g|carbs|carbs g|carbohydrate|kohlenhydrate|kohlenhydrate g|net carbs g)$/, 'carbohydrate', 1],
  [/^(fat|fats|fat g|total fat|fett|fett g)$/, 'fat', 1],
  [/^(saturated fat|saturated fat g|saturated|sat fat g|gesattigte fettsauren)$/, 'saturated_fat', 1],
  [/^(polyunsaturated fat|polyunsaturated g)$/, 'polyunsaturated_fat', 1],
  [/^(monounsaturated fat|monounsaturated g)$/, 'monounsaturated_fat', 1],
  [/^(trans fat|trans fats g)$/, 'trans_fat', 1],
  [/^(fiber|fiber g|fibre|fibre g|ballaststoffe)$/, 'fibre', 1],
  [/^(sugar|sugar g|sugars|sugars g|zucker)$/, 'sugars', 1],
  [/^(sodium|sodium mg|natrium mg)$/, 'sodium', 1],
  [/^(potassium|potassium mg)$/, 'potassium', 1],
  [/^(cholesterol|cholesterol mg)$/, 'cholesterol', 1],
  // micronutrients only with a unit in the header: MyFitnessPal's plain "Calcium" is % of daily value
  [/^calcium mg$/, 'calcium', 1],
  [/^iron mg$/, 'iron', 1],
  [/^magnesium mg$/, 'magnesium', 1],
  [/^zinc mg$/, 'zinc', 1],
  [/^vitamin c mg$/, 'vitamin_c', 1],
  [/^vitamin d (ug|µg|mcg)$/, 'vitamin_d', 1],
  [/^vitamin d iu$/, 'vitamin_d', 0.025],
  [/^vitamin b12 (ug|µg|mcg)$/, 'vitamin_b12', 1],
  [/^omega 3 g$/, 'omega3_ala', 1],
  [/^(caffeine mg|caffeine)$/, 'caffeine', 1],
  [/^(alcohol g|alcohol)$/, 'alcohol', 1],
  [/^(water g|water)$/, 'water', 1],
]
const DATE_HEADERS = /^(date|day|datum|tag)$/
/** a row that sums the day up instead of being something eaten (normalised text) */
const TOTAL_ROW = /^(daily |day |days )?(total|totals|summary|sum|gesamt|summe|tagestotal|total du jour|totale|totale giornaliero)$/
const MEAL_HEADERS = /^(meal|group|type|mahlzeit|meal name)$/
const NAME_HEADERS = /^(food name|name|food|description|lebensmittel)$/
const AMOUNT_HEADERS = /^(amount|quantity|menge|serving size)$/
const UNIT_HEADERS = /^(units|unit|einheit)$/
const WEIGHT_HEADERS = /^(weight|weight kg|weight lbs|body weight|gewicht|gewicht kg)$/

/** "2026-10-14", "10/14/2026", "14.10.2026", "14/10/2026" -> ISO, or null. */
export function parseDate(v: string, dayFirst: boolean): string | null {
  const s = v.trim().slice(0, 10)
  let y: number, m: number, d: number
  let r = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s)
  if (r) [y, m, d] = [+r[1], +r[2], +r[3]]
  else if ((r = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(s))) [d, m, y] = [+r[1], +r[2], +r[3]]
  else if ((r = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s))) [m, d, y] = dayFirst ? [+r[2], +r[1], +r[3]] : [+r[1], +r[2], +r[3]]
  else return null
  if (m < 1 || m > 12 || d < 1 || d > 31 || y < 1990 || y > 2100) return null
  // 31.02. does not exist: the date has to survive a round trip
  const t = new Date(Date.UTC(y, m - 1, d))
  if (t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return null
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
}

/** "1,234.5", "1'234,5", "12 g" -> number, or null. */
export function parseNumber(v: string): number | null {
  let s = v.trim().replace(/[\s'’]/g, '').replace(/(g|mg|kcal|kj|kg|lbs?)$/i, '')
  if (!s || s === '-' || s === '--') return null
  if (/^-?\d{1,3}(\.\d{3})+,\d+$/.test(s)) s = s.replace(/\./g, '').replace(',', '.')
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(s)) s = s.replace(/,/g, '') // 1,040 is a thousand and forty
  else if (/^-?\d+,\d+$/.test(s)) s = s.replace(',', '.') // 81,9 is a decimal comma
  else s = s.replace(/,/g, '')
  const n = Number(s)
  return Number.isFinite(n) ? n : null
}

/** Reads one export file. Returns null when it has no date column or nothing we understand. */
export function readExport(text: string, fileName = ''): Parsed | null {
  // FatSecret's Detailed report is not a flat table: day, meal, food and amount are nested lines
  const fatsecret = readFatSecret(text)
  if (fatsecret) return fatsecret
  const rows = parseCsv(text)
  if (rows.length < 2) return null
  const head = rows[0].map(norm)
  const col = (re: RegExp) => head.findIndex((h) => re.test(h))
  const date = col(DATE_HEADERS)
  if (date < 0) return null
  const body = rows.slice(1)
  // US apps write month/day; if any first part is above 12 the file is day/month
  const dayFirst = body.some((r) => {
    const m = /^(\d{1,2})\/(\d{1,2})\//.exec(r[date]?.trim() ?? '')
    return !!m && +m[1] > 12
  })

  // weigh-ins: a weight column, or Cronometer's biometrics (Metric = Weight, Unit, Amount)
  const metric = col(/^metric$/)
  const weightCol = col(WEIGHT_HEADERS)
  if (metric >= 0 || (weightCol >= 0 && col(/^calories|^energy/) < 0)) {
    const unitCol = col(UNIT_HEADERS)
    const amountCol = metric >= 0 ? col(/^amount$/) : weightCol
    const lbsHeader = /lbs?$/.test(head[weightCol] ?? '')
    const weights: WeightRow[] = []
    let skipped = 0
    for (const r of body) {
      if (metric >= 0 && !/weight|gewicht/i.test(r[metric] ?? '')) continue
      const d = parseDate(r[date] ?? '', dayFirst)
      const n = parseNumber(r[amountCol] ?? '')
      const lbs = lbsHeader || /lb/i.test(r[unitCol] ?? '')
      const kg = n === null ? null : lbs ? n * 0.45359237 : n
      if (!d || kg === null || kg < 20 || kg > 400) skipped++
      else weights.push({ date: d, kg: Math.round(kg * 10) / 10 })
    }
    if (!weights.length) return null
    return { app: metric >= 0 ? 'cronometer' : 'generic', kind: 'weight', foods: [], weights, skipped, columns: [] }
  }

  const nutrientCols: { i: number; code: NutrientCode; factor: number }[] = []
  head.forEach((h, i) => {
    const hit = NUTRIENT_HEADERS.find(([re]) => re.test(h))
    if (hit && !nutrientCols.some((c) => c.code === hit[1])) nutrientCols.push({ i, code: hit[1], factor: hit[2] })
  })
  if (!nutrientCols.some((c) => c.code === 'energy')) return null
  const meal = col(MEAL_HEADERS)
  const name = col(NAME_HEADERS)
  const amount = col(AMOUNT_HEADERS)
  const unit = col(UNIT_HEADERS)
  const app: ImportApp =
    name >= 0 && head.includes('group') ? 'cronometer' : name < 0 && meal >= 0 ? 'myfitnesspal' : /lose ?it/i.test(fileName) || (head.includes('type') && unit >= 0) ? 'loseit' : 'generic'
  const foods: FoodRow[] = []
  let skipped = 0
  for (const r of body) {
    const d = parseDate(r[date] ?? '', dayFirst)
    const nutrients: NutrientMap = {}
    for (const c of nutrientCols) {
      const n = parseNumber(r[c.i] ?? '')
      if (n !== null && n >= 0) nutrients[c.code] = Math.round(n * c.factor * 100) / 100
    }
    if (!d || nutrients.energy === undefined) {
      skipped++
      continue
    }
    const mealName = meal >= 0 ? r[meal]?.trim() || null : null
    // some exports add a per-day sum ("Total", "Daily Total") among the meals; importing it would count the day twice
    if (TOTAL_ROW.test(norm(mealName ?? '')) || (name >= 0 && TOTAL_ROW.test(norm(r[name] ?? '')))) {
      skipped++
      continue
    }
    // MyFitnessPal's nutrition export has one row per meal and day, not per food
    const label = name >= 0 && r[name]?.trim() ? r[name].trim() : mealName ? `${appName(app)}: ${mealName}` : appName(app)
    const amt = [amount >= 0 ? r[amount]?.trim() : '', unit >= 0 ? r[unit]?.trim() : ''].filter(Boolean).join(' ')
    foods.push({ date: d, meal: mealName, name: label.slice(0, 200), amount: amt || null, nutrients })
  }
  if (!foods.length) return null
  return { app, kind: 'food', foods, weights: [], skipped, columns: nutrientCols.map((c) => c.code) }
}

export function appName(app: ImportApp): string {
  return app === 'myfitnesspal' ? 'MyFitnessPal' : app === 'cronometer' ? 'Cronometer' : app === 'loseit' ? 'Lose It!' : app === 'fatsecret' ? 'FatSecret' : 'Import'
}

/** Their meal name -> one of our slots: by name first, then by time of day words, else snacks. */
export function mapMeal(meal: string | null, slots: { id: string; name: string }[]): string {
  const ids = slots.map((s) => s.id)
  const pick = (id: string) => (ids.includes(id) ? id : null)
  if (meal) {
    const m = norm(meal)
    const byName = slots.find((s) => norm(s.name) === m)
    if (byName) return byName.id
    if (/breakfast|fruhstuck|morning/.test(m)) return pick('breakfast') ?? ids[0]
    if (/lunch|mittag/.test(m)) return pick('lunch') ?? ids[Math.min(1, ids.length - 1)]
    if (/dinner|supper|abend/.test(m)) return pick('dinner') ?? ids[Math.min(2, ids.length - 1)]
  }
  return pick('snacks') ?? ids[ids.length - 1]
}
