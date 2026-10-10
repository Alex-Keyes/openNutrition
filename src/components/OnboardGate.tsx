'use client'
// New accounts start with the setup survey. Accounts from before the survey existed count as set
// up once they have targets; once finished or skipped this does nothing.
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useApi } from '@/lib/client/api'
import type { Targets } from '@/lib/client/types'
import { useApp } from './AppProvider'

export function OnboardGate() {
  const { user } = useApp()
  const router = useRouter()
  const flag = user.settings.onboarded
  const targets = useApi<{ current: Targets | null }>(flag === undefined ? '/api/v1/me/targets' : null)
  const pending = flag === false || (flag === undefined && targets.data !== undefined && !targets.data.current)
  useEffect(() => {
    if (pending) router.replace('/welcome')
  }, [pending, router])
  return null
}
