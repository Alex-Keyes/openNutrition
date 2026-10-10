'use client'
// New accounts start with the setup survey; once it is finished or skipped this does nothing.
import { useRouter } from 'next/navigation'
import { useEffect } from 'react'
import { useApp } from './AppProvider'

export function OnboardGate() {
  const { user } = useApp()
  const router = useRouter()
  const pending = user.settings.onboarded !== true
  useEffect(() => {
    if (pending) router.replace('/welcome')
  }, [pending, router])
  return null
}
