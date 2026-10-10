import { Suspense } from 'react'
import { AppProvider } from '@/components/AppProvider'
import { TabBar } from '@/components/TabBar'
import { Toaster } from '@/components/ui'
import { OfflineBanner } from '@/components/OfflineBanner'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <Suspense>
        <OfflineBanner />
        <main className="app vfade">{children}</main>
        <TabBar />
        <Toaster />
      </Suspense>
    </AppProvider>
  )
}
