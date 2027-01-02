import { GA_TRACKING_ID } from '@/features/analytics'
import { UpdateNotice } from '@/features/offline'
import styles from '@/styles/global.css?inline'
import { assetUrl } from '@/utils/assetUrl'
import { Outlet, Scripts, ScrollRestoration } from 'react-router'
import { Providers } from './providers'

export function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />

        <title>Sightread</title>
        <meta name="author" content="Jake Fried" />
        <meta name="description" content="app for learning piano" />

        {/* Open Graph */}
        <meta property="og:title" content="Sightread" />
        <meta property="og:site_name" content="Sightread" />
        <meta property="og:description" content="app for learning piano" />
        <meta property="og:image" content={assetUrl('/images/mode_falling_notes_screenshot.png')} />
        <meta
          property="og:image:alt"
          content="Sightread demo displaying falling notes visualization"
        />

        {/* Twitter */}
        <meta name="twitter:card" content="summary_large_image" />
        <meta
          name="twitter:image"
          content="https://sightread.dev/images/mode_falling_notes_screenshot.png"
        />
        <meta
          name="twitter:image:alt"
          content="Sightread demo displaying falling notes visualization"
        />

        {/* Favicons */}
        <link rel="icon" href={assetUrl('/favicon.ico')} />
        <link rel="apple-touch-icon" href={assetUrl('/icon-192.png')} />

        {/* Lets the browser install the app */}
        <link rel="manifest" href={assetUrl('/manifest.webmanifest')} />
        <meta name="theme-color" content="#7f22fe" />

        {/* Global Site Tag (gtag.js) - Google Analytics */}
        {GA_TRACKING_ID && (
          <>
            <script defer src={`https://www.googletagmanager.com/gtag/js?id=${GA_TRACKING_ID}`} />
            <script
              dangerouslySetInnerHTML={{
                __html: `
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', '${GA_TRACKING_ID}', {
      page_path: window.location.pathname,
    });`,
              }}
            />
          </>
        )}

        {/* Manually inserted styles */}
        <style dangerouslySetInnerHTML={{ __html: styles }} />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  )
}

export default function App() {
  return (
    <Providers>
      <Outlet />
      <UpdateNotice />
    </Providers>
  )
}
