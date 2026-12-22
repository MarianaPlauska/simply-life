import * as Notifications from 'expo-notifications'
import { Platform } from 'react-native'
import type { CadenceNotice, NotifyCadence } from '@simply-life/shared'

const AXEL_CATEGORY = 'axel-actions'
/** remédio do servidor: Feito / Adiar 30 min (mesmos ids, o /api/push-action trata) */
const MED_CATEGORY = 'axel-med'
/** aviso local de tarefa: Feito / Adiar agem no aparelho, sem token de servidor */
export const TASK_CATEGORY = 'tarefa-acoes'
/** notificação fixa do Android: "Anotar" com campo de texto, sem abrir o app */
const STICKY_CATEGORY = 'axel-sticky'

/**
 * Canal próprio. O Android congela importância e Não perturbe no primeiro uso,
 * então um id novo vale mais do que editar o canal antigo.
 * HIGH é notificação de app (ícone e texto). Não é alarme do relógio.
 */
const ALERT_CHANNEL = 'sunfy-avisos-2'

function withAlertChannel(trigger: Notifications.NotificationTriggerInput): Notifications.NotificationTriggerInput
{
  if (Platform.OS !== 'android' || !trigger) return trigger
  return { ...trigger, channelId: ALERT_CHANNEL } as Notifications.NotificationTriggerInput
}

let canalPronto: Promise<void> | null = null

/** Agenda com o canal já criado (no Android, aviso num canal que não existe some sem erro) e deixa a falha no log. */
async function agendar(req: Notifications.NotificationRequestInput): Promise<string | null>
{
  canalPronto ??= setNativeAndroidChannel().catch((e) =>
  {
    canalPronto = null
    console.warn('[avisos] canal', e)
  })
  await canalPronto
  try
  {
    return await Notifications.scheduleNotificationAsync(req)
  }
  catch (e)
  {
    console.warn('[avisos] agendar', req.identifier ?? '', e)
    return null
  }
}

export type NativePushResponse = {
  actionIdentifier: string
  url: string | null
  actionToken: string | null
  userText: string | null
  /** id da notificação no aparelho, para tirar da bandeja depois da ação */
  notificationId: string
  taskId: string | null
  /** "YYYY-MM-DDTHH:MM" do aviso de tarefa que tocou */
  avisoAt: string | null
  /** remédio adiado pela tela de Saúde (aviso local) */
  medId: number | null
}

function toResponse(response: Notifications.NotificationResponse): NativePushResponse
{
  const data = (response.notification.request.content.data || {}) as Record<string, unknown>
  const str = (v: unknown) => (typeof v === 'string' ? v : null)
  return {
    actionIdentifier: response.actionIdentifier,
    url: str(data.url),
    actionToken: str(data.actionToken),
    userText: response.userText ?? null,
    notificationId: response.notification.request.identifier,
    taskId: str(data.taskId),
    avisoAt: str(data.avisoAt),
    medId: typeof data.medId === 'number' ? data.medId : null,
  }
}

export async function dismissNativeNotification(id: string): Promise<void>
{
  await Notifications.dismissNotificationAsync(id).catch(() => undefined)
}

export async function configureNativePush(): Promise<void>
{
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldShowList: true,
    }),
  })

  try
  {
    await Notifications.setNotificationCategoryAsync(AXEL_CATEGORY, [
      {
        identifier: 'done',
        buttonTitle: 'Feito',
        options: { opensAppToForeground: false },
      },
      {
        identifier: 'snooze',
        buttonTitle: 'Soneca',
        options: { opensAppToForeground: false },
      },
    ])
  }
  catch
  {
    /* categorias opcionais */
  }

  try
  {
    await Notifications.setNotificationCategoryAsync(MED_CATEGORY, [
      {
        identifier: 'done',
        buttonTitle: 'Feito',
        options: { opensAppToForeground: false },
      },
      {
        identifier: 'snooze',
        buttonTitle: 'Adiar 30 min',
        options: { opensAppToForeground: false },
      },
    ])
    await Notifications.setNotificationCategoryAsync(TASK_CATEGORY, [
      {
        identifier: 'tarefa-feito',
        buttonTitle: 'Feito',
        options: { opensAppToForeground: false },
      },
      {
        identifier: 'tarefa-adiar',
        buttonTitle: 'Adiar',
        options: { opensAppToForeground: false },
      },
    ])
  }
  catch
  {
    /* categorias opcionais */
  }

  try
  {
    await Notifications.setNotificationCategoryAsync(STICKY_CATEGORY, [
      {
        identifier: 'anotar',
        buttonTitle: 'Anotar',
        textInput: { submitButtonTitle: 'Salvar', placeholder: 'Ex.: pagar a luz amanhã' },
        options: { opensAppToForeground: false },
      },
    ])
  }
  catch
  {
    /* categorias opcionais */
  }
}

export async function setNativeAndroidChannel(): Promise<void>
{
  if (Platform.OS !== 'android') return
  await Notifications.setNotificationChannelAsync('default', {
    name: 'SunFy',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 250, 250, 250],
    sound: 'default',
  })
  await Notifications.setNotificationChannelAsync(ALERT_CHANNEL, {
    name: 'Avisos do SunFy',
    importance: Notifications.AndroidImportance.HIGH,
    vibrationPattern: [0, 180, 120, 180],
    sound: 'default',
    // Só passa no Não perturbe depois que a pessoa liga o SunFy na tela do sistema.
    bypassDnd: true,
    enableVibrate: true,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  })
}

/** Aviso imediato para a pessoa confirmar que o celular recebeu. */
export async function sendTestAlert(): Promise<boolean>
{
  const granted = await requestNativePushPermission()
  if (!granted) return false
  await setNativeAndroidChannel()
  await agendar({
    content: {
      title: 'SunFy',
      body: 'Aviso de teste. Ícone e texto, como qualquer app.',
      sound: 'default',
      color: '#E8734A',
    },
    trigger: withAlertChannel({
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 2,
    }),
  })
  return true
}

const TESTE_ID = 'sunfy-teste-1min'

/** Teste pelo mesmo caminho dos avisos reais: agendado para daqui a 1 minuto, com a tela apagada vale. */
export async function testarAvisoEmUmMinuto(): Promise<boolean>
{
  const granted = await requestNativePushPermission()
  if (!granted) return false
  const id = await agendar({
    identifier: TESTE_ID,
    content: { title: 'SunFy', body: 'Teste de aviso: se chegou na hora, os avisos estão funcionando.', sound: 'default' },
    trigger: withAlertChannel({ type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(Date.now() + 60000) }),
  })
  return id != null
}

export type AvisosAgendados = { permissao: string; total: number; tarefas: number; blocos: number; ritmo: number }

export async function contarAvisosAgendados(): Promise<AvisosAgendados>
{
  const { status } = await Notifications.getPermissionsAsync()
  const all = await Notifications.getAllScheduledNotificationsAsync().catch(() => [])
  const com = (prefixos: string[]) => all.filter((n) => prefixos.some((p) => n.identifier.startsWith(p))).length
  return {
    permissao: status,
    total: all.length,
    tarefas: com(['sunfy-aviso-', 'axel-lembrete-']),
    blocos: com(['mundo-bloco-', 'axel-trans-']),
    ritmo: com(['axel-cadence-']),
  }
}

export async function getNativeExpoPushToken(projectId?: string): Promise<string>
{
  const res = await Notifications.getExpoPushTokenAsync(
    projectId ? { projectId } : undefined,
  )
  return res.data
}

export async function requestNativePushPermission(): Promise<boolean>
{
  const { status: existing } = await Notifications.getPermissionsAsync()
  let finalStatus = existing
  if (existing !== 'granted')
  {
    const { status } = await Notifications.requestPermissionsAsync()
    finalStatus = status
  }
  return finalStatus === 'granted'
}

export function addNativePushResponseListener(
  handler: (payload: NativePushResponse) => void,
): () => void
{
  const sub = Notifications.addNotificationResponseReceivedListener((response) => handler(toResponse(response)))
  return () => sub.remove()
}

export async function getLastNativePushResponse(): Promise<NativePushResponse | null>
{
  const last = await Notifications.getLastNotificationResponseAsync()
  return last ? toResponse(last) : null
}

/** Depois de tratar a ação que abriu o app, para ela não rodar de novo no próximo início. */
export async function clearLastNativePushResponse(): Promise<void>
{
  await Notifications.clearLastNotificationResponseAsync().catch(() => undefined)
}

const EVENING_ID = 'axel-evening-plan'
const MORNING_ID = 'axel-morning-first-step'
const CHECKIN_ID = 'sunfy-morning-checkin'

/** Um aviso por dia, às 8h30, só se ainda falta sono ou humor. Some quando os dois estão feitos. */
export async function syncMorningCheckInReminder(missing: { sleep: boolean; mood: boolean }): Promise<void>
{
  await Notifications.cancelScheduledNotificationAsync(CHECKIN_ID).catch(() => undefined)
  if (!missing.sleep && !missing.mood) return
  const perm = await Notifications.getPermissionsAsync()
  if (!perm.granted) return
  await setNativeAndroidChannel()
  const at = new Date()
  at.setSeconds(0, 0)
  at.setHours(8, 30, 0, 0)
  if (at.getTime() <= Date.now() + 30000) at.setDate(at.getDate() + 1)
  const { title, body } = missing.sleep && missing.mood
    ? { title: 'Bom dia. Como foi a noite?', body: 'Anote o sono e como você acordou. Leva uns segundos e ajuda a entender seus dias.' }
    : missing.sleep
      ? { title: 'Bom dia. Quanto você dormiu?', body: 'Anote o sono de hoje. Leva uns segundos.' }
      : { title: 'Como você está hoje?', body: 'Um toque registra o humor. Não tem resposta certa.' }
  await agendar({
    identifier: CHECKIN_ID,
    content: {
      title,
      body,
      sound: 'default',
      data: { url: '/(tabs)/saude' },
    },
    trigger: withAlertChannel({ type: Notifications.SchedulableTriggerInputTypes.DATE, date: at }),
  })
}

/** Lembrete diário local do ritual da noite (não depende de servidor). */
export async function scheduleEveningPlanReminder(hour: number, minute: number): Promise<boolean>
{
  const granted = await requestNativePushPermission()
  if (!granted) return false
  await Notifications.cancelScheduledNotificationAsync(EVENING_ID).catch(() => undefined)
  await agendar({
    identifier: EVENING_ID,
    content: {
      title: 'Planejar amanhã',
      body: 'Uns 3 minutos para o Axel deixar o seu amanhã do tamanho certo.',
      data: { url: '/planejar-amanha' },
    },
    trigger: withAlertChannel({
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    }),
  })
  return true
}

export async function cancelEveningPlanReminder(): Promise<void>
{
  await Notifications.cancelScheduledNotificationAsync(EVENING_ID).catch(() => undefined)
}

/** Uma vez, na manhã do dia planejado: só o primeiro passo, sem lista. */
export async function scheduleMorningFirstStep(when: Date, firstStep: string): Promise<void>
{
  if (when.getTime() <= Date.now()) return
  const granted = await requestNativePushPermission()
  if (!granted) return
  await Notifications.cancelScheduledNotificationAsync(MORNING_ID).catch(() => undefined)
  await agendar({
    identifier: MORNING_ID,
    content: {
      title: 'Seu primeiro passo de hoje',
      body: firstStep,
      data: { url: '/' },
    },
    trigger: withAlertChannel({ type: Notifications.SchedulableTriggerInputTypes.DATE, date: when }),
  })
}

const FOCUS_END_ID = 'axel-focus-end'

/** Aviso de fim do timer mesmo com o app em segundo plano. */
export async function scheduleFocusEnd(seconds: number, taskTitle: string | null): Promise<void>
{
  await Notifications.cancelScheduledNotificationAsync(FOCUS_END_ID).catch(() => undefined)
  if (seconds < 5) return
  const perm = await Notifications.getPermissionsAsync()
  if (!perm.granted) return
  await agendar({
    identifier: FOCUS_END_ID,
    content: {
      title: 'O tempo do foco acabou',
      body: taskTitle ? `${taskTitle}: pode parar aqui ou continuar mais um pouco.` : 'Pode parar aqui ou continuar mais um pouco.',
      data: { url: '/foco' },
    },
    trigger: withAlertChannel({
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: Math.round(seconds),
    }),
  })
}

export async function cancelFocusEnd(): Promise<void>
{
  await Notifications.cancelScheduledNotificationAsync(FOCUS_END_ID).catch(() => undefined)
}

const TRANSITION_PREFIX = 'axel-trans-'
const STICKY_ID = 'axel-sticky-plan'

/** Avisos antes das próximas atividades de hoje (substitui os anteriores). */
export async function scheduleTransitionAlerts(alerts: { at: Date; title: string; body: string }[]): Promise<void>
{
  const perm = await Notifications.getPermissionsAsync()
  const all = await Notifications.getAllScheduledNotificationsAsync().catch(() => [])
  await Promise.all(all
    .filter((n) => n.identifier.startsWith(TRANSITION_PREFIX))
    .map((n) => Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined)))
  if (!perm.granted) return
  const now = Date.now()
  let i = 0
  for (const a of alerts)
  {
    if (a.at.getTime() <= now + 30000) continue
    await agendar({
      identifier: `${TRANSITION_PREFIX}${i}`,
      content: { title: a.title, body: a.body, data: { url: '/' } },
      trigger: withAlertChannel({ type: Notifications.SchedulableTriggerInputTypes.DATE, date: a.at }),
    })
    i += 1
    if (i >= 20) break
  }
}

let lastStickyTitle = ''

/** Android: notificação fixa "Agora · Depois" (alternativa grátis ao widget no Expo Go). */
export async function showStickyPlan(title: string, body: string): Promise<void>
{
  if (Platform.OS !== 'android') return
  const perm = await Notifications.getPermissionsAsync()
  if (!perm.granted) return
  lastStickyTitle = title
  await agendar({
    identifier: STICKY_ID,
    content: {
      title,
      body,
      sticky: true,
      autoDismiss: false,
      categoryIdentifier: STICKY_CATEGORY,
      data: { url: '/' },
      ...(Platform.OS === 'android' ? { channelId: ALERT_CHANNEL } : {}),
    },
    trigger: null,
  })
}

/** Depois do "Anotar": repõe a notificação fixa (tira o "enviando") com a confirmação. */
export async function confirmStickyNote(text: string): Promise<void>
{
  if (!lastStickyTitle) return
  await showStickyPlan(lastStickyTitle, `Anotado: ${text}`)
}

export async function clearStickyPlan(): Promise<void>
{
  await Notifications.dismissNotificationAsync(STICKY_ID).catch(() => undefined)
}

const TASK_REMINDER_PREFIX = 'axel-lembrete-'

/**
 * Lembrete pedido pela pessoa (Dump, "lembrar mãe às 18h"): uma vez, na hora dita.
 * A hora foi escolhida por ela, então não é adiada; no silêncio (22h às 8h) chega sem som.
 */
export async function scheduleTaskReminder(input: {
  id: string
  at: Date
  title: string
  body: string
  quiet?: boolean
}): Promise<boolean>
{
  if (input.at.getTime() <= Date.now() + 30000) return false
  const granted = await requestNativePushPermission()
  if (!granted) return false
  const identifier = `${TASK_REMINDER_PREFIX}${input.id}`
  await Notifications.cancelScheduledNotificationAsync(identifier).catch(() => undefined)
  await agendar({
    identifier,
    content: {
      title: input.title,
      body: input.body,
      sound: input.quiet ? false : 'default',
      categoryIdentifier: TASK_CATEGORY,
      data: { url: `/task/${input.id}`, taskId: input.id },
    },
    trigger: withAlertChannel({ type: Notifications.SchedulableTriggerInputTypes.DATE, date: input.at }),
  })
  return true
}

export async function cancelTaskReminder(id: string): Promise<void>
{
  await Notifications.cancelScheduledNotificationAsync(`${TASK_REMINDER_PREFIX}${id}`).catch(() => undefined)
}

const BLOCO_PREFIX = 'mundo-bloco-'

export type BlocoReminder = { key: string; at: Date; title: string; body: string; url: string }

/** Meu Mundo: troca todos os avisos dos blocos pelos da lista (o iOS guarda no máximo 64). */
export async function scheduleBlocoReminders(items: BlocoReminder[]): Promise<void>
{
  const all = await Notifications.getAllScheduledNotificationsAsync().catch(() => [])
  for (const n of all)
  {
    if (n.identifier.startsWith(BLOCO_PREFIX))
    {
      await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined)
    }
  }
  const upcoming = items
    .filter((i) => i.at.getTime() > Date.now() + 30000)
    .sort((a, b) => a.at.getTime() - b.at.getTime())
    .slice(0, 40)
  if (!upcoming.length) return
  const granted = await requestNativePushPermission()
  if (!granted) return
  for (const i of upcoming)
  {
    await agendar({
      identifier: `${BLOCO_PREFIX}${i.key}`,
      content: { title: i.title, body: i.body, sound: 'default', data: { url: i.url } },
      trigger: withAlertChannel({ type: Notifications.SchedulableTriggerInputTypes.DATE, date: i.at }),
    }).catch(() => undefined)
  }
}

const CADENCE_PREFIX = 'axel-cadence-'
/** aviso fixo antigo das 16h; sai de quem já tinha agendado */
const OLD_CURIOSITY_ID = 'axel-curiosity-card'

/** Troca os avisos do ritmo escolhido pelos da lista (hoje e amanhã com conteúdo real). */
export async function scheduleCadenceAlerts(cadence: NotifyCadence, notices: CadenceNotice[] = []): Promise<void>
{
  await Notifications.cancelScheduledNotificationAsync(OLD_CURIOSITY_ID).catch(() => undefined)
  const all = await Notifications.getAllScheduledNotificationsAsync().catch(() => [])
  for (const n of all)
  {
    if (n.identifier.startsWith(CADENCE_PREFIX))
    {
      await Notifications.cancelScheduledNotificationAsync(n.identifier).catch(() => undefined)
    }
  }
  if (cadence === 'off' || !notices.length) return
  await setNativeAndroidChannel()
  const perm = await Notifications.getPermissionsAsync()
  if (!perm.granted) return
  for (const n of notices)
  {
    if (n.at.getTime() <= Date.now() + 30000) continue
    await agendar({
      identifier: `${CADENCE_PREFIX}${n.key}`,
      content: {
        title: n.title,
        body: n.body,
        sound: 'default',
        color: '#E8734A',
        data: { url: n.url },
      },
      trigger: withAlertChannel({ type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.at }),
    }).catch(() => undefined)
  }
}

/** Remédio adiado pela tela de Saúde: um aviso local daqui a alguns minutos, com Feito e Adiar. */
export async function adiarRemedio(input: { medId: number; nome: string; minutos: number }): Promise<Date | null>
{
  const granted = await requestNativePushPermission()
  if (!granted) return null
  const at = new Date(Date.now() + input.minutos * 60000)
  const id = await agendar({
    identifier: `med-adiado-${input.medId}`,
    content: {
      title: `Hora de tomar ${input.nome}`,
      body: `Você adiou ${input.minutos} min. Quando tomar, toque em Feito.`,
      sound: 'default',
      categoryIdentifier: MED_CATEGORY,
      data: { url: '/(tabs)/saude', medId: input.medId },
    },
    trigger: withAlertChannel({ type: Notifications.SchedulableTriggerInputTypes.DATE, date: at }),
  })
  return id ? at : null
}

export async function cancelarRemedioAdiado(medId: number): Promise<void>
{
  await Notifications.cancelScheduledNotificationAsync(`med-adiado-${medId}`).catch(() => undefined)
}

const AVISO_PREFIX = 'sunfy-aviso-'
/** O Android guarda no máximo ~500 alarmes por app; os avisos de tarefa ficam bem abaixo disso. */
const AVISO_MAX = 64

export type TaskAviso = {
  key: string
  at: Date
  title: string
  body: string
  url: string
  quiet?: boolean
  taskId?: string
  /** a linha AVISO: da anotação ("YYYY-MM-DDTHH:MM"), para o Adiar mover o aviso certo */
  avisoAt?: string
}

/** Pede a permissão de notificação na hora em que a pessoa escolhe um aviso. */
export async function ensureAvisoPermission(): Promise<boolean>
{
  try
  {
    return await requestNativePushPermission()
  }
  catch
  {
    return false
  }
}

/**
 * Deixa agendado no Android exatamente os avisos das tarefas (linhas AVISO: da anotação).
 * Cancela os que sumiram (tarefa feita, apagada ou com id trocado depois de sincronizar)
 * e agenda os que faltam. Roda ao abrir o app, então reinstalar ou trocar de celular não perde aviso.
 * Sem permissão não pergunta nada: a pergunta acontece quando a pessoa escolhe o aviso.
 */
export async function syncTaskAvisos(items: TaskAviso[]): Promise<void>
{
  const { status } = await Notifications.getPermissionsAsync()
  if (status !== 'granted') return
  const agora = Date.now() + 30000
  const desejados = new Map<string, TaskAviso>()
  for (const i of [...items].filter((x) => x.at.getTime() > agora).sort((a, b) => a.at.getTime() - b.at.getTime()))
  {
    if (desejados.size >= AVISO_MAX) break
    desejados.set(`${AVISO_PREFIX}${i.key}`, i)
  }
  const agendados = await Notifications.getAllScheduledNotificationsAsync()
  const existentes = new Set<string>()
  for (const n of agendados)
  {
    const id = n.identifier
    if (!id.startsWith(AVISO_PREFIX)) continue
    // os agendados antes dos botões Feito / Adiar saem e voltam com a categoria
    // o tipo do Android não declara categoryIdentifier, mas o módulo nativo devolve
    const categoria = (n.content as { categoryIdentifier?: string | null }).categoryIdentifier
    if (desejados.has(id) && categoria === TASK_CATEGORY) existentes.add(id)
    else await Notifications.cancelScheduledNotificationAsync(id).catch(() => undefined)
  }
  for (const [identifier, i] of desejados)
  {
    if (existentes.has(identifier)) continue
    await agendar({
      identifier,
      content: {
        title: i.title,
        body: i.body,
        sound: i.quiet ? false : 'default',
        categoryIdentifier: TASK_CATEGORY,
        data: { url: i.url, taskId: i.taskId ?? null, avisoAt: i.avisoAt ?? null },
      },
      trigger: withAlertChannel({ type: Notifications.SchedulableTriggerInputTypes.DATE, date: i.at }),
    }).catch(() => undefined)
  }
}
