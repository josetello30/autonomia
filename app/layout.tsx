import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { JetBrains_Mono, Space_Grotesk } from 'next/font/google'
import { PointerGlow } from '@/components/pointer-glow'
import './globals.css'

const display = Space_Grotesk({ subsets: ['latin'], variable: '--font-display', display: 'swap' })
const tech = JetBrains_Mono({ subsets: ['latin'], variable: '--font-tech', display: 'swap' })

export const metadata: Metadata = {
  title: 'GestIA — Accesibilidad por gestos faciales e IA',
  description:
    'Controla tus dispositivos mediante gestos faciales e inteligencia artificial. Busca comandos en lenguaje natural y encuentra el gesto perfecto para cada acción.',
  generator: 'v0.app',
  icons: {
    icon: '/favicon.ico',
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  colorScheme: 'dark',
  themeColor: '#060913',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="es" className={`${display.variable} ${tech.variable}`} suppressHydrationWarning>
      <head>
        {/* Decide antes de pintar si se muestra la animación de apertura (una vez por sesión, solo en el inicio). */}
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var d=document.documentElement;if(location.pathname==="/"&&!sessionStorage.getItem("gestia-intro-vista")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){d.classList.add("intro-playing")}}catch(e){}`,
          }}
        />
        <noscript>
          <style>{`.intro-overlay{display:none!important}`}</style>
        </noscript>
      </head>
      <body className="antialiased">
        <PointerGlow />
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
