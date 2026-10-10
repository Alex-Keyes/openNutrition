'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useState } from 'react'
import Icon from './Icon'
import { useApp } from './AppProvider'
import { AddSheet } from './AddSheet'

export function TabBar() {
  const { t } = useApp()
  const path = usePathname()
  const [adding, setAdding] = useState(false)
  const on = (p: string) => (p === '/' ? path === '/' : path.startsWith(p))
  const tab = (href: string, icon: string, label: string) => (
    <Link href={href} className={on(href) ? 'on' : ''} aria-current={on(href) ? 'page' : undefined}>
      <Icon name={icon} />
      <span>{label}</span>
    </Link>
  )
  return (
    <>
      <nav id="tabbar" aria-label="Main">
        {tab('/', 'house', t('tab.today'))}
        {tab('/supplements', 'pill', t('tab.supplements'))}
        <button type="button" className="tab-add" onClick={() => setAdding(true)} aria-haspopup="dialog">
          <span className="add-dot">
            <Icon name="plus" />
          </span>
          <span>{t('tab.add')}</span>
        </button>
        {/* Stats sits where openGym has it, right of the centre button */}
        {tab('/stats', 'chart', t('tab.insights'))}
        {tab('/settings', 'gear', t('tab.settings'))}
      </nav>
      <AddSheet open={adding} onClose={() => setAdding(false)} />
    </>
  )
}
