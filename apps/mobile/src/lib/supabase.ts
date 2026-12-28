import 'react-native-url-polyfill/auto'
import { createClient, type Session } from '@supabase/supabase-js'
import * as SecureStore from 'expo-secure-store'
import { Platform } from 'react-native'

const ExpoSecureStoreAdapter = {
  getItem: (key: string) =>
  {
    if (Platform.OS === 'web')
    {
      return Promise.resolve(typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null)
    }
    return SecureStore.getItemAsync(key)
  },
  setItem: (key: string, value: string) =>
  {
    if (Platform.OS === 'web')
    {
      if (typeof localStorage !== 'undefined') localStorage.setItem(key, value)
      return Promise.resolve()
    }
    return SecureStore.setItemAsync(key, value)
  },
  removeItem: (key: string) =>
  {
    if (Platform.OS === 'web')
    {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key)
      return Promise.resolve()
    }
    return SecureStore.deleteItemAsync(key)
  },
}

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? ''
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? ''

export const supabaseConfigured = Boolean(url && anon)

// mesma chave padrão do supabase-js: quem já está conectado continua conectado
const SESSION_KEY = `sb-${new URL(url || 'https://placeholder.supabase.co').hostname.split('.')[0]}-auth-token`

/** Sessão guardada no aparelho, mesmo com o token vencido e sem rede para renovar. */
export async function readStoredSession(): Promise<Session | null>
{
  const raw = await ExpoSecureStoreAdapter.getItem(SESSION_KEY)
  return raw ? (JSON.parse(raw) as Session) : null
}

export function clearStoredSession(): Promise<void>
{
  return ExpoSecureStoreAdapter.removeItem(SESSION_KEY)
}

export const supabase = createClient(
  url || 'https://placeholder.supabase.co',
  anon || 'placeholder',
  {
    auth: {
      storage: ExpoSecureStoreAdapter,
      storageKey: SESSION_KEY,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: Platform.OS === 'web',
      flowType: 'pkce',
    },
  },
)
