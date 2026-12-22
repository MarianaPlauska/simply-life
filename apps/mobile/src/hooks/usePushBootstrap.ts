import { useEffect, useRef } from 'react'
import { Platform } from 'react-native'
import { useRouter } from 'expo-router'
import { adiarParaAmanha, localTodayIso, type MobileTask } from '@simply-life/shared'
import { useAuthStore } from '../store/authStore'
import { useDataStore } from '../store/dataStore'
import { useHealthExtrasStore } from '../store/healthExtrasStore'
import { readDumpLocally } from '../lib/dumpCaptureApi'
import { usePrefsStore } from '../store/prefsStore'
import {
  handlePushActionAsync,
  registerExpoPushAsync,
  unregisterExpoPushAsync,
} from '../lib/pushRegister'
import { mapPushUrlToRoute } from '../lib/pushDeepLink'
import {
  adiarRemedio,
  addNativePushResponseListener,
  clearLastNativePushResponse,
  confirmStickyNote,
  dismissNativeNotification,
  getLastNativePushResponse,
  scheduleCadenceAlerts,
  type NativePushResponse,
} from '../lib/pushNotifications'

const TAREFA_ACOES = new Set(['tarefa-feito', 'tarefa-adiar'])

/** Feito / Adiar do aviso local de remédio (o do servidor vem com actionToken). */
async function agirNoRemedio(payload: NativePushResponse): Promise<void>
{
  const medId = payload.medId
  if (medId == null) return
  const med = useDataStore.getState().medicamentos.find((m) => m.id === medId)
  if (payload.actionIdentifier === 'done')
  {
    if (med && !med.tomado) await useDataStore.getState().toggleMedicamento(medId, useAuthStore.getState().isGuest)
    // app aberto pela notificação: carrega o histórico antes de gravar, para não sobrescrever
    await useHealthExtrasStore.getState().hydrate()
    useHealthExtrasStore.getState().setMedDayStatus(medId, 'tomado')
  }
  else if (med)
  {
    await adiarRemedio({ medId, nome: med.nome, minutos: 30 })
  }
  await dismissNativeNotification(payload.notificationId)
}
/** a mesma resposta chega pelo listener e por getLast no início a frio: age uma vez só */
const tratadas = new Set<string>()

/** No início a frio as tarefas ainda estão carregando: espera a tarefa aparecer. */
function esperarTarefa(taskId: string, ms = 15000): Promise<MobileTask | null>
{
  const achar = () => useDataStore.getState().tasks.find((t) => t.id === taskId) ?? null
  const ja = achar()
  if (ja) return Promise.resolve(ja)
  return new Promise((resolve) =>
  {
    const timer = setTimeout(() =>
    {
      unsub()
      resolve(null)
    }, ms)
    const unsub = useDataStore.subscribe(() =>
    {
      const t = achar()
      if (!t) return
      clearTimeout(timer)
      unsub()
      resolve(t)
    })
  })
}

/** Feito / Adiar do aviso de tarefa: age no aparelho, sem abrir o app nem passar pelo servidor. */
async function agirNaTarefa(payload: NativePushResponse): Promise<void>
{
  const chave = `${payload.notificationId}:${payload.actionIdentifier}`
  if (tratadas.has(chave)) return
  tratadas.add(chave)
  void dismissNativeNotification(payload.notificationId)
  if (!payload.taskId) return
  const task = await esperarTarefa(payload.taskId)
  if (!task || task.status === 'done') return
  const isGuest = useAuthStore.getState().isGuest
  if (payload.actionIdentifier === 'tarefa-feito')
  {
    await useDataStore.getState().toggleTaskDone(task.id, isGuest)
    return
  }
  // useTaskAvisos reagenda o aviso movido para amanhã
  const r = adiarParaAmanha({
    hoje: localTodayIso(),
    dataVencimento: task.dataVencimento,
    notas: task.anotacao,
    avisoAt: payload.avisoAt,
  })
  await useDataStore.getState().patchTask(task.id, r, isGuest)
}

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
      if (!last) return
      if (TAREFA_ACOES.has(last.actionIdentifier))
      {
        void agirNaTarefa(last).catch(() => undefined).finally(() => clearLastNativePushResponse())
        return
      }
      if (userId) navigateFromPush(router, userId, last.url)
    })

    return addNativePushResponseListener((payload) =>
    {
      if (TAREFA_ACOES.has(payload.actionIdentifier))
      {
        void agirNaTarefa(payload).catch(() => undefined).finally(() => clearLastNativePushResponse())
        return
      }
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
      if (payload.medId != null && (payload.actionIdentifier === 'done' || payload.actionIdentifier === 'snooze'))
      {
        void agirNoRemedio(payload).catch(() => undefined).finally(() => clearLastNativePushResponse())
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
