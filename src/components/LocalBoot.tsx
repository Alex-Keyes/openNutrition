'use client'
// The on-phone app, while its database starts: on the very first start the food catalogue is
// unpacked, which takes a few seconds, and a blank skeleton alone would look stuck.
import { useEffect, useState } from 'react'
import { translator } from '@/i18n'
import { pickLocale } from '@/i18n/locales'

export function LocalBoot() {
  const [step, setStep] = useState('opening')
  useEffect(() => {
    let off = () => {}
    let gone = false
    void import('@local/client').then((m) => {
      if (gone) return
      m.warmUp()
      setStep(m.bootState().step)
      off = m.onBoot(setStep)
    })
    return () => {
      gone = true
      off()
    }
  }, [])
  const t = translator(pickLocale(typeof navigator === 'undefined' ? null : navigator.language))
  const text = step === 'error' ? t('local.boot.failed') : step === 'catalogue' ? t('local.boot.catalogue') : t('local.boot.opening')
  return <p className="text-center small muted" style={{ marginTop: 20 }} role="status">{text}</p>
}
