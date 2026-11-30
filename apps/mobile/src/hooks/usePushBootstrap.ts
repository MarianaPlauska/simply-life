import { useEffect, useRef } from 'react'
import { Platform } from 'react-native'
import { useRouter } from 'expo-router'
import { useAuthStore } from '../store/authStore'
import { useDataStore } from '../store/dataStore'
import { readDumpLocally } from '../lib/dumpCaptureApi'
import { usePrefsStore } from '../store/prefsStore'
import {
  handlePushActionAsync,
  registerExpoPushAsync,
  unregisterExpoPushAsync,
} from '../lib/pushRegister'
import { mapPushUrlToRoute } from '../lib/pushDeepLink'
import {
  addNativePushResponseListener,
  confirmStickyNote,
  getLastNativePushResponse,
  scheduleCadenceAlerts,
} from '../lib/pushNotifications'

function navigateFromPush(
  router: ReturnType<typeof useRouter>,
  userId: string | null,
  url: string | null,
)
{
  const route = url ? mapPushUrlToRoute(url) : null
  if (route && userId) router.push(route as never)
}

/** Registra token Expo após login e navega a partir do payload `url`. */
export function usePushBootstrap(): void
{
  const userId = useAuthStore((s) => s.userId)
  const isGuest = useAuthStore((s) => s.isGuest)
  const prefsLoaded = usePrefsStore((s) => s.loaded)
  const notifyCadence = usePrefsStore((s) => s.prefs.notify_cadence)
  const router = useRouter()
  const registeredFor = useRef<string | null>(null)

  useEffect(() =>
  {
    if (!userId || isGuest) return
    if (!prefsLoaded) return

    if (notifyCadence === 'off')
    {
      registeredFor.current = null
      void unregisterExpoPushAsync()
      void scheduleCadenceAlerts('off')
      return
    }

    if (registeredFor.current === userId) return
    registeredFor.current = userId
    // web: sem toque da pessoa, só renova se a permissão já foi dada
    // os avisos do ritmo são montados em useCadenceNotices, com o conteúdo do dia
    void registerExpoPushAsync(Platform.OS !== 'web')
  }, [userId, isGuest, prefsLoaded, notifyCadence])

  useEffect(() =>
  {
    if (Platform.OS === 'web') return

    void getLastNativePushResponse().then((last) =>
    {
      if (last && userId) navigateFromPush(router, userId, last.url)
    })

    return addNativePushResponseListener((payload) =>
    {
      // "Anotar" da notificação fixa: passa pelo mesmo leitor do Dump, sem abrir o app
      if (payload.actionIdentifier === 'anotar')
      {
        const text = payload.userText?.trim()
        if (!text) return
        const items = readDumpLocally(text, new Date())
        void useDataStore.getState().commitDumpItems(items, useAuthStore.getState().isGuest)
          .then(() => confirmStickyNote(text))
          .catch(() => undefined)
        return
      }
      if ((payload.actionIdentifier === 'done' || payload.actionIdentifier === 'snooze')
        && payload.actionToken)
      {
        void handlePushActionAsync(payload.actionIdentifier, payload.actionToken)
        return
      }
      navigateFromPush(router, userId, payload.url)
    })
  }, [router, userId])
}
