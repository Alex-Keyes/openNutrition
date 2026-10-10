'use client'
import { notFound, useParams, useRouter } from 'next/navigation'
import { useApp } from '@/components/AppProvider'
import { Header } from '@/components/ui'
import { PAGES, SettingsPageBody, type PageId } from '../sections'

export default function SettingsSubPage() {
  const { t } = useApp()
  const router = useRouter()
  const { page } = useParams<{ page: string }>()
  if (!(page in PAGES)) notFound()
  const id = page as PageId
  return (
    <div className="vfade" key={id}>
      <Header title={t(PAGES[id].title)} back={{ label: t('settings.title'), onClick: () => (history.length > 1 ? router.back() : router.push('/settings')) }} />
      <SettingsPageBody page={id} />
    </div>
  )
}
