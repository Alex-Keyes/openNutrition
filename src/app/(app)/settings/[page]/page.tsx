'use client'
import { notFound, useParams, useRouter } from 'next/navigation'
import { useApp } from '@/components/AppProvider'
import { Header } from '@/components/ui'
import { goBack } from '@/lib/client/format'
import { PAGES, SettingsPageBody, type PageId } from '../sections'

export default function SettingsSubPage() {
  const { t } = useApp()
  const router = useRouter()
  const { page } = useParams<{ page: string }>()
  if (!(page in PAGES)) notFound()
  const id = page as PageId
  return (
    <div className="vfade" key={id}>
      <Header title={t(PAGES[id].title)} back={{ label: t('settings.title'), onClick: () => goBack(router, '/settings') }} />
      <SettingsPageBody page={id} />
    </div>
  )
}
