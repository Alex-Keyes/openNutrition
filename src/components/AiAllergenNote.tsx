'use client'
// Under a food the AI recognised (photo or description): the allergens it thinks the food
// usually contains, when the person said in Settings that they avoid them. A guess about the
// usual recipe, not a label, and the note says so.
import { useApp } from '@/components/AppProvider'
import Icon from '@/components/Icon'
import type { MessageKey } from '@/i18n'

export function AiAllergenNote({ allergens }: { allergens?: readonly string[] | null }) {
  const { t, user } = useApp()
  const hit = (allergens ?? []).filter((a) => user.settings.allergens?.includes(a as never))
  if (!hit.length) return null
  return (
    <div className="banner bad mt-1.5 !mb-0" role="note">
      <Icon name="warning" />
      <span>{t('allergen.aiWarn', { list: hit.map((a) => t(`allergen.${a}` as MessageKey)).join(', ') })}</span>
    </div>
  )
}
