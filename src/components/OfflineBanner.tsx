'use client'
import Icon from './Icon'
import { useApp } from './AppProvider'
import { useOnline } from '@/lib/client/api'

export function OfflineBanner() {
  const { t } = useApp()
  const online = useOnline()
  if (online) return null
  return (
    <div className="fixed inset-x-0 top-0 z-[45] px-4" style={{ paddingTop: 'calc(var(--sat) + 6px)' }}>
      <div className="banner mx-auto max-w-[640px]" role="status">
        <Icon name="cloudSlash" />
        <span>{t('common.offline')}</span>
      </div>
    </div>
  )
}
