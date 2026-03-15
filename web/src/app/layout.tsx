import type { Metadata } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'BIS Mark Detective',
  description: 'Verify if certification marks are authentic or fake'
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-gray-950 text-white flex flex-col">
        <header className="bg-gray-900 border-b border-gray-800 py-4">
          <div className="max-w-4xl mx-auto px-4">
            <h1 className="text-2xl font-bold text-blue-400">
              🔍 BIS Mark Detective
            </h1>
            <p className="text-sm text-gray-400 mt-1">
              Verify certification mark authenticity — works on mobile
            </p>
          </div>
        </header>

        <main className="flex-1 max-w-4xl mx-auto px-4 py-8 w-full">
          {children}
        </main>

        <footer className="bg-gray-900 border-t border-gray-800 py-4 text-center text-xs text-gray-500">
          Team Vortex · BIS Hackathon 2026 · Jorhat Engineering College
        </footer>
      </body>
    </html>
  )
}
