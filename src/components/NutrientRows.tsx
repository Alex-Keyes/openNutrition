'use client'
// A nutrition table that never hides the difference between known, estimated and missing.
import type { NutrientCode, NutrientFlags, NutrientMap } from '@/lib/nutrients/registry'
import { NUTRIENTS } from '@/lib/nutrients/registry'
import type { MessageKey } from '@/i18n'
import { useApp } from './AppProvider'

const FLAG_KEY: Record<string, MessageKey> = {
  trace: 'food.trace',
  derived: 'food.derived',
  calculated: 'food.calculated',
  estimated: 'food.estimated',
  partial: 'food.partial',
}

export function flagLabel(t: (k: MessageKey) => string, flag: string | undefined) {
  return flag && FLAG_KEY[flag] ? t(FLAG_KEY[flag]) : null
}

export function NutrientRows({ nutrients, flags = {}, codes, showMissing = true }: { nutrients: NutrientMap; flags?: NutrientFlags; codes?: NutrientCode[]; showMissing?: boolean }) {
  const { t, fmt } = useApp()
  const list = (codes ?? NUTRIENTS.map((n) => n.code as NutrientCode)).filter((c) => c !== 'water')
  const known = list.filter((c) => nutrients[c] !== undefined)
  const missingCore = list.filter((c) => nutrients[c] === undefined && NUTRIENTS.find((n) => n.code === c && 'core' in n && n.core))
  const indent = new Set<NutrientCode>(['sugars', 'starch', 'fibre', 'saturated_fat', 'monounsaturated_fat', 'polyunsaturated_fat', 'trans_fat'])
  return (
    <div>
      <dl className="text-[0.9375rem]">
        {known.map((c) => {
          const flag = flagLabel(t, flags[c])
          return (
            <div key={c} className="flex justify-between gap-3 py-[7px] hair">
              <dt className={indent.has(c) ? 'ps-3 muted' : ''}>{t(`nutrient.${c}` as MessageKey)}</dt>
              <dd className="num text-end">
                {flags[c] === 'trace' ? <span className="muted">{t('food.trace')}</span> : fmt.nutrient(c, nutrients[c]!)}
                {flag && flags[c] !== 'trace' && <span className={'ms-2 tag ' + (flags[c] === 'partial' ? 'warn' : 'info')}>{flag}</span>}
              </dd>
            </div>
          )
        })}
      </dl>
      {showMissing && missingCore.length > 0 && (
        <p className="small miss mt-2">{t('food.missingValues', { list: missingCore.map((c) => t(`nutrient.${c}` as MessageKey)).join(', ') })}</p>
      )}
    </div>
  )
}
