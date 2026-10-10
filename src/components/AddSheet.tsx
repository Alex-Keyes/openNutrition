'use client'
// The "+" action sheet: the four ways to log something, reachable from every screen.
import { useRouter, useSearchParams } from 'next/navigation'
import Icon from './Icon'
import { useApp } from './AppProvider'
import { Sheet } from './ui'
import { localISO } from '@/lib/client/format'

export function defaultMeal(slots: { id: string }[]): string {
  const h = new Date().getHours()
  const ids = slots.map((s) => s.id)
  const pick = h < 10 ? 'breakfast' : h < 15 ? 'lunch' : h < 21 ? 'dinner' : 'snacks'
  return ids.includes(pick) ? pick : (ids[0] ?? 'breakfast')
}

export function AddSheet({ open, onClose, date, meal }: { open: boolean; onClose: () => void; date?: string; meal?: string }) {
  const { t, user } = useApp()
  const router = useRouter()
  const params = useSearchParams()
  const d = date ?? params.get('date') ?? localISO()
  const m = meal ?? defaultMeal(user.settings.mealSlots)
  const go = (path: string) => {
    onClose()
    router.push(path)
  }
  const q = `?date=${d}&meal=${m}`
  const items = [
    { icon: 'magnifier', label: t('dash.quick.food'), path: `/add${q}` },
    { icon: 'barcode', label: t('dash.quick.scan'), path: `/scan${q}` },
    { icon: 'camera', label: t('dash.quick.photo'), path: `/photo${q}` },
    { icon: 'pill', label: t('dash.quick.supplement'), path: `/supplements?log=1&date=${d}` },
  ]
  return (
    <Sheet open={open} onClose={onClose} title={t('tab.add')}>
      <div className="grid grid-cols-4 gap-2 pb-2">
        {items.map((i) => (
          <button key={i.path} className="flex flex-col items-center gap-2 rounded-[var(--r-card)] bg-surface py-4 press" onClick={() => go(i.path)}>
            <span className="text-acc text-[26px]">
              <Icon name={i.icon} />
            </span>
            <span className="text-[13px]">{i.label}</span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}
