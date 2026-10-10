'use client'
import { useEffect } from 'react'

export function RegisterSW() {
  useEffect(() => {
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return
    navigator.serviceWorker
      .register('/sw.js')
      .then(() => navigator.serviceWorker.ready)
      // warm the main screens so the app opens offline on any tab (only once signed in)
      .then((reg) => {
        if (!location.pathname.startsWith('/login') && !location.pathname.startsWith('/register')) reg.active?.postMessage({ type: 'warm' })
      })
      .catch(() => {})
  }, [])
  return null
}
