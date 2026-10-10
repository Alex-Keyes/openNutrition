'use client'
// Privacy notice template. Operators: replace the bracketed parts with your details.
import { useApi } from '@/lib/client/api'
import { PublicShell } from '../PublicShell'

export default function PrivacyPage() {
  const r = useApi<{ sources: { id: string; name: string; live: boolean }[]; ai: { provider: string; thirdParty: boolean } }>('/api/v1/sources')
  const live = r.data?.sources.filter((s) => s.live) ?? []
  return (
    <PublicShell title="Privacy">
      <article className="grid gap-4 text-[15px] leading-relaxed">
        <p className="banner info">This is the privacy notice template that ships with openNutrition. The operator of this server should fill in the parts in [brackets].</p>
        <section><h2 className="font-semibold mb-1">Who runs this server</h2><p>[Operator name, contact email, country]. openNutrition is self-hosted software; the operator, not the openNutrition project, is responsible for this instance.</p></section>
        <section><h2 className="font-semibold mb-1">What is stored</h2><p>Your account (email, name, password hash), your diary entries, recipes, saved meals, supplements and intakes, body weight, targets and settings. Meal photos are stored only if you choose a retention period in Settings; by default they are deleted right after analysis. Everything is stored in this server&apos;s database.</p></section>
        <section><h2 className="font-semibold mb-1">What leaves this server</h2>
          <ul className="list-disc ps-5">
            {live.map((s) => (
              <li key={s.id}>{s.name}: only the barcode or search words you look up, when you scan or press the online search button. No account data.</li>
            ))}
            {r.data && r.data.ai.provider !== 'none' && (
              <li>AI photo analysis ({r.data.ai.provider}): the meal photo you submit, resized and without metadata. {r.data.ai.thirdParty ? 'This provider runs outside this server; you must opt in in Settings first.' : 'The operator runs this provider on their own infrastructure.'}</li>
            )}
            {!live.length && r.data?.ai.provider === 'none' && <li>Nothing. No online sources are enabled.</li>}
          </ul>
        </section>
        <section><h2 className="font-semibold mb-1">No tracking</h2><p>No advertising, no analytics, no tracking pixels and no telemetry. Product images from Open Food Facts load from their servers when shown.</p></section>
        <section><h2 className="font-semibold mb-1">Your rights</h2><p>Export everything as JSON and delete your account in Settings at any time. Deleting removes your data from the database; backups made by the operator are kept for [retention period].</p></section>
        <section><h2 className="font-semibold mb-1">Not medical advice</h2><p>openNutrition shows the data you enter and label data from public databases. Targets are set by you. Nothing in the app is medical or dietary advice.</p></section>
      </article>
    </PublicShell>
  )
}
