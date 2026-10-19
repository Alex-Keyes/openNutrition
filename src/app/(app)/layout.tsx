import { Suspense } from 'react'
import { AppProvider } from '@/components/AppProvider'
import { TabBar } from '@/components/TabBar'
import { Toaster } from '@/components/ui'
import { OfflineBanner } from '@/components/OfflineBanner'
import { OnboardGate } from '@/components/OnboardGate'
import { PullRefresh } from '@/components/PullRefresh'
import { DocTitle } from '@/components/DocTitle'

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppProvider>
      <Suspense>
        <OnboardGate />
        <OfflineBanner />
        <PullRefresh />
        <main className="app vfade">{children}</main>
        <TabBar />
        <Toaster />
        <DocTitle />
      </Suspense>
    </AppProvider>
  )
}
