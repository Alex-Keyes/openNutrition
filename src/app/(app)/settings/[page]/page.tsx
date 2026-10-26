'use client'
import { notFound, useParams } from 'next/navigation'
import { useApp } from '@/components/AppProvider'
import { Header } from '@/components/ui'
import { PAGES, SettingsPageBody, type PageId } from '../sections'

export default function SettingsSubPage() {
  const { t } = useApp()
  const { page } = useParams<{ page: string }>()
  if (!(page in PAGES)) notFound()
  const id = page as PageId
  return (
    <div key={id}>
      <Header title={t(PAGES[id].title)} back={{ label: t('settings.title'), to: '/settings' }} />
      <SettingsPageBody page={id} />
    </div>
  )
}
