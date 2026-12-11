import type { Metadata, Viewport } from "next"
import "./globals.css"

export const metadata: Metadata = {
  title: "NextCode Cloud",
  description: "Controle seus projetos NextCode de qualquer lugar.",
  applicationName: "NextCode Cloud",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "NextCode" },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#090b10",
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="pt-BR"><body>{children}</body></html>
}
