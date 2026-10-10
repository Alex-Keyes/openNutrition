'use client'
// A search sheet that returns one catalogue food (recipe ingredients, photo corrections).
import { useEffect, useState } from 'react'
import type { Food } from '@/lib/client/types'
import { useApi } from '@/lib/client/api'
import { useApp } from './AppProvider'
import { FoodRow } from './FoodRow'
import { Empty, Sheet, Skeleton } from './ui'

export function FoodPicker({ open, onClose, onPick, initialQuery = '' }: { open: boolean; onClose: () => void; onPick: (f: Food) => void; initialQuery?: string }) {
  const { t } = useApp()
  return (
    <Sheet open={open} onClose={onClose} title={t('common.search')} full>
      <PickerBody key={initialQuery} initialQuery={initialQuery} onPick={onPick} />
    </Sheet>
  )
}

function PickerBody({ initialQuery, onPick }: { initialQuery: string; onPick: (f: Food) => void }) {
  const { t } = useApp()
  const [q, setQ] = useState(initialQuery)
  const [dq, setDq] = useState(initialQuery)
  useEffect(() => {
    const id = setTimeout(() => setDq(q.trim()), 250)
    return () => clearTimeout(id)
  }, [q])
  const r = useApi<{ items: Food[] }>(dq.length >= 2 ? `/api/v1/foods?q=${encodeURIComponent(dq)}&pageSize=15` : null)
  return (
    <>
      <input className="field on2 mb-3" type="search" autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('add.searchPlaceholder')} aria-label={t('add.searchPlaceholder')} />
      {r.loading && <Skeleton h={56} />}
      {r.data && r.data.items.length === 0 && <Empty icon="magnifier" title={t('add.noResults')} />}
      {r.data && r.data.items.length > 0 && <section className="sect-b">{r.data.items.map((f) => <FoodRow key={f.id} food={f} onClick={() => onPick(f)} />)}</section>}
    </>
  )
}
