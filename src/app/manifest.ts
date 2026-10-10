import type { MetadataRoute } from 'next'
import { headers } from 'next/headers'

// Long-press shortcuts on the home-screen icon, in the device's language.
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const de = ((await headers()).get('accept-language') ?? '').toLowerCase().startsWith('de')
  const icon = [{ src: '/icons/icon-192.png', sizes: '192x192' }]
  return {
    name: 'openNutrition',
    short_name: 'openNutrition',
    description: de ? 'Ernährung, Supplements und Körpergewicht auf deinem eigenen Server.' : 'Self-hosted nutrition, supplement and body-weight tracking.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#000000',
    theme_color: '#000000',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: de ? 'Essen eintragen' : 'Add food', url: '/add', icons: icon },
      { name: de ? 'Barcode scannen' : 'Scan barcode', url: '/scan', icons: icon },
      { name: de ? 'Essensfoto' : 'Meal photo', url: '/photo', icons: icon },
      { name: de ? 'Glas Wasser (+250 ml)' : 'Glass of water (+250 ml)', url: '/?water=250', icons: icon },
    ],
  }
}
