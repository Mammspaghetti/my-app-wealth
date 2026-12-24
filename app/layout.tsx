import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { LoginDialog } from "./login-dialog";
import { Nav } from "./nav";
import { SaveStatus } from "./save-status";
import { Sidebar } from "./sidebar";
import { ThemeToggle } from "./theme-toggle";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "État de mes finances",
  description: "Suivi mensuel de mes finances",
};

const themeScript = `(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t||"dark"})()`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="fr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      // Le script ci-dessous modifie <html> avant que React ne prenne la main.
      suppressHydrationWarning
    >
      <head>
        {/* Applique le thème avant le premier affichage, sans flash. */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full flex flex-col">
        <header className="topbar">
          <ThemeToggle />
          <span className="brand max-sm:hidden">Mes finances</span>
          {/* Sur téléphone, les onglets passent sur leur propre ligne. */}
          <div className="flex min-w-0 max-md:order-last max-md:w-full">
            <Nav />
          </div>
          <SaveStatus />
        </header>
        <div className="mx-auto flex w-full max-w-[1760px] flex-col gap-4 px-4 pt-4 lg:flex-row lg:items-start lg:pt-0">
          <LoginDialog />
          <Sidebar />
          <main className="flex min-w-0 flex-1 flex-col gap-4 pt-2 pb-12 lg:pt-6">
            {children}
          </main>
        </div>
      </body>
    </html>
  );
}
