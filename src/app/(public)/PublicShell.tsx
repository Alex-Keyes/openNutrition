'use client'
import Link from 'next/link'
import { useSyncExternalStore, type ReactNode } from 'react'
import { translator, type T } from '@/i18n'
import { Mark } from '@/components/Logo'

export function useBrowserT(): T {
  const locale = useSyncExternalStore(() => () => {}, () => (navigator.language.toLowerCase().startsWith('de') ? 'de' : 'en'), () => 'en')
  return translator(locale)
}

export function PublicShell({ title, children }: { title: string; children: ReactNode }) {
  const t = useBrowserT()
  return (
    <main className="app">
      <Link href="/" className="inline-flex items-center gap-2 mt-4 mb-2"><Mark size={32} /><span className="font-semibold">openNutrition</span></Link>
      <header className="hdr"><div><h1>{title}</h1></div></header>
      <div className="vfade">{children}</div>
      <p className="small dim mt-8">{t('app.tagline')}</p>
    </main>
  )
}
