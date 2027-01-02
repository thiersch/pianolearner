import { getLocale, useLanguage } from '@/features/i18n'
import { PlayerProvider } from '@/features/player'
import * as RadixToast from '@radix-ui/react-toast'
import { TooltipProvider } from '@radix-ui/react-tooltip'
import { PropsWithChildren, useEffect } from 'react'
import { I18nProvider } from 'react-aria'

export function Providers({ children }: PropsWithChildren<{}>) {
  const language = useLanguage()
  useEffect(() => {
    document.documentElement.lang = language
  }, [language])
  return (
    <I18nProvider locale={getLocale(language)}>
      <PlayerProvider>
        <RadixToast.ToastProvider swipeDirection="right" duration={2000}>
          {children}
        </RadixToast.ToastProvider>
      </PlayerProvider>
    </I18nProvider>
  )
}
