import type { Metadata, Viewport } from 'next'
import './globals.css'
import { RegisterSW } from '@/components/RegisterSW'

export const metadata: Metadata = {
  title: 'openNutrition',
  description: 'Self-hosted nutrition, supplement and body-weight tracking. Your data, your server.',
  applicationName: 'openNutrition',
  appleWebApp: { capable: true, title: 'openNutrition', statusBarStyle: 'black-translucent' },
  icons: { icon: '/icons/favicon-32.png', apple: '/icons/apple-touch-icon.png' },
}

export const viewport: Viewport = {
  themeColor: '#000000',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // Android: the keyboard shrinks the layout, so bottom sheets stay above it
  interactiveWidget: 'resizes-content',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark">
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  )
}
