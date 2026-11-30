import { useEffect } from 'react'
import { AppState, Platform } from 'react-native'
import { useAuthStore } from '../store/authStore'
import { flushQueue } from '../lib/offlineQueue'

/** Reenvia o que ficou na fila offline: ao entrar, ao voltar para o app e quando a rede volta (web). */
export function useOfflineSync(): void
{
  const userId = useAuthStore((s) => s.userId)
  const isGuest = useAuthStore((s) => s.isGuest)

  useEffect(() =>
  {
    if (!userId || isGuest) return
    const flush = () => void flushQueue().catch(() => undefined)
    flush()
    const sub = AppState.addEventListener('change', (state) =>
    {
      if (state === 'active') flush()
    })
    if (Platform.OS === 'web' && typeof window !== 'undefined') window.addEventListener('online', flush)
    return () =>
    {
      sub.remove()
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.removeEventListener('online', flush)
    }
  }, [userId, isGuest])
}
