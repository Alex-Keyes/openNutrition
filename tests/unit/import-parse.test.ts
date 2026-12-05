import { describe, expect, it } from 'vitest'
import { mapMeal, parseCsv, parseDate, parseNumber, readExport } from '@/lib/import/parse'

const MFP = `Date,Meal,Calories,Fat (g),Saturated Fat,Polyunsaturated Fat,Monounsaturated Fat,Trans Fat,Cholesterol,Sodium (mg),Potassium,Carbohydrates (g),Fiber,Sugar,Protein (g),Vitamin A,Vitamin C,Calcium,Iron,Note
2026-09-01,Breakfast,520.4,18.2,6,2,7,0,210,640,410,58.1,7,12,32.5,10,4,15,20,
2026-09-01,Lunch,"1,040",35,10,4,15,0,95,1200,900,110,9,8,62,,,,,"rice, chicken"
2026-09-02,Dinner,880,30,9,3,12,0,120,980,700,90,8,6,55,5,10,8,12,
`
const CRONO = `Day,Time,Group,Food Name,Amount,Energy (kcal),Alcohol (g),Caffeine (mg),Water (g),Calcium (mg),Iron (mg),Vitamin D (IU),Carbs (g),Fiber (g),Sugars (g),Fat (g),Saturated (g),Protein (g),Sodium (mg)
2026-09-03,08:12,Breakfast,"Oats, rolled",80.00 g,303.2,0.00,0.00,8.00,42.00,3.40,0.00,54.10,8.10,0.80,5.20,0.90,10.60,1.60
2026-09-03,12:40,Lunch,Chicken breast,200.00 g,330.0,0.00,0.00,130.00,10.00,1.00,40.00,0.00,0.00,0.00,7.20,2.00,62.00,148.00
`
const LOSEIT = `Date,Name,Type,Quantity,Units,Calories,Fat (g),Protein (g),Carbohydrates (g),Saturated Fat (g),Sugars (g),Fiber (g),Cholesterol (mg),Sodium (mg)
09/04/2026,Banana,Breakfast,1,Each,105,0.4,1.3,27,0.1,14,3.1,0,1
09/04/2026,Pizza,Dinner,2,Slice,570,22,24,66,10,7,4,50,1300
`
const WEIGHT = `Date,Weight (kg),Body Fat %
2026-09-01,82.4,18
14.09.2026,"81,9",
`
const BIOMETRICS = `Day,Group,Metric,Unit,Amount
2026-09-01,Biometrics,Weight,lbs,180.0
2026-09-01,Biometrics,Body Fat,%,18
`

describe('csv', () => {
  it('handles quotes, commas, line breaks and semicolons', () => {
    expect(parseCsv('a,b\n"x, y","say ""hi"""\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"']])
    expect(parseCsv('a;b\r\n1;"2\n3"')).toEqual([['a', 'b'], ['1', '2\n3']])
  })
  it('reads dates and numbers the way people write them', () => {
    expect(parseDate('2026-09-01', false)).toBe('2026-09-01')
    expect(parseDate('09/04/2026', false)).toBe('2026-09-04')
    expect(parseDate('09/04/2026', true)).toBe('2026-04-09')
    expect(parseDate('14.09.2026', false)).toBe('2026-09-14')
    expect(parseDate('yesterday', false)).toBeNull()
    expect(parseNumber('1,040')).toBe(1040)
    expect(parseNumber("1'234,5")).toBe(1234.5)
    expect(parseNumber('81,9')).toBe(81.9)
    expect(parseNumber('12 g')).toBe(12)
    expect(parseNumber('')).toBeNull()
  })
})

describe('reading exports', () => {
  it('MyFitnessPal: one row per meal, % daily value columns ignored', () => {
    const p = readExport(MFP)!
    expect(p).toMatchObject({ app: 'myfitnesspal', kind: 'food', skipped: 0 })
    expect(p.foods).toHaveLength(3)
    expect(p.foods[1]).toMatchObject({ date: '2026-09-01', meal: 'Lunch', name: 'MyFitnessPal: Lunch', nutrients: { energy: 1040, protein: 62, sodium: 1200 } })
    expect(p.foods[0].nutrients.calcium).toBeUndefined()
    expect(p.columns).not.toContain('calcium')
  })
  it('Cronometer servings: food names, amounts, micronutrients with units, IU converted', () => {
    const p = readExport(CRONO)!
    expect(p.app).toBe('cronometer')
    expect(p.foods[0]).toMatchObject({ name: 'Oats, rolled', meal: 'Breakfast', amount: '80.00 g', nutrients: { energy: 303.2, carbohydrate: 54.1, calcium: 42, iron: 3.4 } })
    expect(p.foods[1].nutrients.vitamin_d).toBe(1)
  })
  it('Lose It!: US dates', () => {
    const p = readExport(LOSEIT, 'LoseIt-export.csv')!
    expect(p.app).toBe('loseit')
    expect(p.foods[1]).toMatchObject({ date: '2026-09-04', name: 'Pizza', meal: 'Dinner', amount: '2 Slice', nutrients: { energy: 570, fat: 22 } })
  })
  it('weigh-ins, in kg or from Cronometer biometrics in lbs', () => {
    expect(readExport(WEIGHT)).toMatchObject({ kind: 'weight', weights: [{ date: '2026-09-01', kg: 82.4 }, { date: '2026-09-14', kg: 81.9 }] })
    expect(readExport(BIOMETRICS)).toMatchObject({ app: 'cronometer', kind: 'weight', weights: [{ date: '2026-09-01', kg: 81.6 }] })
  })
  it('says no to files it cannot use', () => {
    expect(readExport('name,price\nmilk,1.20')).toBeNull()
    expect(readExport('Date,Note\n2026-09-01,hi')).toBeNull()
  })
})

describe('day totals', () => {
  it('are skipped, so a day is not counted twice (#4)', () => {
    const csv = `Date,Meal,Calories,Fat (g),Carbohydrates (g),Protein (g)
2026-09-01,Breakfast,500,10,60,30
2026-09-01,Snacks,1291,40,150,60
2026-09-01,Total,1791,50,210,90
2026-09-02,Lunch,800,20,90,50
2026-09-02,Daily Total,800,20,90,50
`
    const p = readExport(csv, 'Nutrition-Summary.csv')!
    expect(p.foods.map((f) => f.meal)).toEqual(['Breakfast', 'Snacks', 'Lunch'])
    expect(p.foods.reduce((a, f) => a + (f.nutrients.energy ?? 0), 0)).toBe(2591)
    expect(p.skipped).toBe(2)
  })
  it('also when the sum sits in the food name column', () => {
    const csv = `Day,Time,Group,Food Name,Amount,Energy (kcal),Protein (g)
2026-09-03,08:12,Breakfast,Oats,80 g,303,10
2026-09-03,,,Total,,303,10
`
    const p = readExport(csv, 'servings.csv')!
    expect(p.foods.map((f) => f.name)).toEqual(['Oats'])
  })
})

describe('meal mapping', () => {
  const slots = [{ id: 'breakfast', name: 'Breakfast' }, { id: 'lunch', name: 'Lunch' }, { id: 'dinner', name: 'Dinner' }, { id: 'snacks', name: 'Snacks' }, { id: 'pre', name: 'Pre-workout' }]
  it('maps by name, then by time-of-day words, else snacks', () => {
    expect(mapMeal('Pre-workout', slots)).toBe('pre')
    expect(mapMeal('Frühstück', slots)).toBe('breakfast')
    expect(mapMeal('Uncategorized', slots)).toBe('snacks')
    expect(mapMeal(null, [{ id: 'm1', name: 'Morgen' }, { id: 'm2', name: 'Abend' }])).toBe('m2')
  })
})

describe('impossible dates', () => {
  it('are rejected instead of reaching the database', () => {
    expect(parseDate('31.02.2026', false)).toBeNull()
    expect(parseDate('2026-04-31', false)).toBeNull()
    expect(parseDate('29.02.2028', false)).toBe('2028-02-29')
  })
})
