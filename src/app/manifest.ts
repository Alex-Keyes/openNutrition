import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'openNutrition',
    short_name: 'openNutrition',
    description: 'Self-hosted nutrition, supplement and body-weight tracking.',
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
      { name: 'Scan barcode', url: '/scan', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
      { name: 'Add food', url: '/add', icons: [{ src: '/icons/icon-192.png', sizes: '192x192' }] },
    ],
  }
}
