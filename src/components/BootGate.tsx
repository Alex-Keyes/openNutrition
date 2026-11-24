'use client'
// Lifts the boot screen on pages that have nothing to wait for (sign-in, public pages). Inside the
// app, AppProvider lifts it once the account has loaded; its loading view is marked data-boot-wait.
// Also lifts it on a script error or after 15 s, so it never stays forever (unless the on-phone app
// is still unpacking and said so).
import { useEffect } from 'react'
import { bootIsHeld, hideBoot } from '@/lib/client/boot'

export function BootGate() {
  useEffect(() => {
    if (!document.querySelector('[data-boot-wait]')) hideBoot()
    const onError = () => hideBoot(true)
    window.addEventListener('error', onError)
    const id = setTimeout(function check() {
      if (bootIsHeld()) return
      hideBoot()
    }, 15000)
    return () => {
      window.removeEventListener('error', onError)
      clearTimeout(id)
    }
  }, [])
  return null
}
