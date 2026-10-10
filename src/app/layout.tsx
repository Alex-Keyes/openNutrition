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
        {/* the chosen theme before the first paint, so a dark-mode choice on a light phone does not flash */}
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('on-theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t)}catch(e){}" }} />
      </head>
      <body>
        {children}
        <RegisterSW />
      </body>
    </html>
  )
}
