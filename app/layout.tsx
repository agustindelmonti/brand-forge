import type { Metadata } from 'next'
import { Geist, Geist_Mono } from 'next/font/google'
import './globals.css'

const geistSans = Geist({ subsets: ['latin'], variable: '--font-geist-sans' })
const geistMono = Geist_Mono({ subsets: ['latin'], variable: '--font-geist-mono' })

const description =
  'Describí tu startup y generá logos, íconos y paletas en grillas de 4 ideas. Upscale, variá e iterá en un moodboard infinito. Hecho con Supabase.'

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'https://brand-forge-henna.vercel.app'),
  title: 'BrandForge | Tu marca, cuatro ideas por vez',
  description,
  openGraph: {
    type: 'website',
    siteName: 'BrandForge',
    locale: 'es_AR',
    url: '/',
    title: 'BrandForge | Tu marca, cuatro ideas por vez',
    description,
  },
  twitter: {
    card: 'summary_large_image',
    title: 'BrandForge | Tu marca, cuatro ideas por vez',
    description,
  },
  icons: { icon: '/icon.svg', apple: '/apple-icon.png' },
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es" className={`${geistSans.variable} ${geistMono.variable} bg-background`}>
      <body className="font-sans antialiased">{children}</body>
    </html>
  )
}
