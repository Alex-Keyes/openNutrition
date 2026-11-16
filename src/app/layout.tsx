import type { Metadata, Viewport } from 'next'
import './globals.css'
import { RegisterSW } from '@/components/RegisterSW'
import { DisplayBoot } from '@/components/DisplayBoot'
import { BOOT_SCRIPT } from '@/lib/client/display'

export const metadata: Metadata = {
  title: 'openNutrition',
  description: 'Self-hosted nutrition, supplement and body-weight tracking. Your data, your server.',
  applicationName: 'openNutrition',
  appleWebApp: { capable: true, title: 'openNutrition', statusBarStyle: 'black-translucent' },
  icons: { icon: '/icons/favicon-32.png', apple: '/icons/apple-touch-icon.png' },
}

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
    { media: '(prefers-color-scheme: light)', color: '#f2f2f7' },
  ],
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // Android: the keyboard shrinks the layout, so bottom sheets stay above it
  interactiveWidget: 'resizes-content',
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* theme, accent, text size and motion before the first paint, so a choice made on this device never flashes */}
        <script dangerouslySetInnerHTML={{ __html: BOOT_SCRIPT }} />
      </head>
      <body>
        {children}
        <RegisterSW />
        <DisplayBoot />
      </body>
    </html>
  )
}
