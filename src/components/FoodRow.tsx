'use client'
import type { Food } from '@/lib/client/types'
import type { MessageKey } from '@/i18n'
import { useApp } from './AppProvider'

/** One catalogue result: name, brand, energy per basis, source, and data-quality hints. */
export function FoodRow({ food, onClick }: { food: Food; onClick: () => void }) {
  const { t, fmt } = useApp()
  const e = food.nutrients.energy
  const per = food.basisUnit === 'g' ? '100 g' : food.basisUnit === 'ml' ? '100 ml' : t('common.serving')
  return (
    <button className="lrow tap" onClick={onClick}>
      <span className="lrow-m">
        <span className="lrow-t truncate">{food.name}</span>
        <span className="lrow-s truncate">
          {food.brand ? `${food.brand} · ` : ''}
          {t(`source.${food.source}` as MessageKey)}
          {food.status === 'pending' && ` · ${t('food.pending').split('.')[0]}`}
          {food.completeness < 0.5 && <span className="miss"> · {Math.round(food.completeness * 100)}%</span>}
        </span>
      </span>
      <span className="lrow-v num text-[15px]">
        {e !== undefined ? fmt.energyNum(e) : <span className="miss">?</span>}
        <span className="block small dim">{per}</span>
      </span>
    </button>
  )
}
