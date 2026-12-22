/** Stub web - Expo Push só existe no iOS/Android. */
export async function requestNativePushPermission(): Promise<boolean>
{
  return false
}

export async function configureNativePush(): Promise<void>
{
}

export async function getNativeExpoPushToken(projectId?: string): Promise<string>
{
  throw new Error('Push nativo indisponível no web')
}

export const TASK_CATEGORY = 'tarefa-acoes'

export type NativePushResponse = {
  actionIdentifier: string
  url: string | null
  actionToken: string | null
  userText: string | null
  notificationId: string
  taskId: string | null
  avisoAt: string | null
  medId: number | null
}

export function addNativePushResponseListener(
  _handler: (payload: NativePushResponse) => void,
): () => void
{
  return () => undefined
}

export async function getLastNativePushResponse(): Promise<NativePushResponse | null>
{
  return null
}

export async function clearLastNativePushResponse(): Promise<void>
{
}

export async function dismissNativeNotification(_id: string): Promise<void>
{
}

export async function setNativeAndroidChannel(): Promise<void>
{
}

/** Web não dispara aviso do sistema. */
export async function sendTestAlert(): Promise<boolean>
{
  return false
}

/** Web: sem notificação local agendada (o card da noite aparece na Home). */
export async function scheduleEveningPlanReminder(_hour: number, _minute: number): Promise<boolean>
{
  return false
}

export async function cancelEveningPlanReminder(): Promise<void>
{
}

export async function scheduleMorningFirstStep(_when: Date, _firstStep: string): Promise<void>
{
}

/** Web: o check-in da manhã não gera aviso local. */
export async function syncMorningCheckInReminder(_missing: { sleep: boolean; mood: boolean }): Promise<void>
{
}

export async function scheduleFocusEnd(_seconds: number, _taskTitle: string | null): Promise<void>
{
}

export async function cancelFocusEnd(): Promise<void>
{
}

export async function scheduleTransitionAlerts(_alerts: { at: Date; title: string; body: string }[]): Promise<void>
{
}

export async function showStickyPlan(_title: string, _body: string): Promise<void>
{
}

export async function confirmStickyNote(_text: string): Promise<void>
{
}

export async function clearStickyPlan(): Promise<void>
{
}

/** Web: sem notificação local agendada; o lembrete fica como tarefa com hora. */
export async function scheduleTaskReminder(_input: {
  id: string
  at: Date
  title: string
  body: string
  quiet?: boolean
}): Promise<boolean>
{
  return false
}

export async function cancelTaskReminder(_id: string): Promise<void>
{
}

export type BlocoReminder = { key: string; at: Date; title: string; body: string; url: string }

/** Web: avisos do Meu Mundo pelo servidor (fase 2). */
export async function scheduleBlocoReminders(_items: BlocoReminder[]): Promise<void>
{
}

/** No navegador o aviso chega pelo servidor, não por um alarme local. */
export async function scheduleCadenceAlerts(_cadence: 'off' | 'once' | 'batch3', _notices: unknown[] = []): Promise<void>
{
}

export type TaskAviso = {
  key: string
  at: Date
  title: string
  body: string
  url: string
  quiet?: boolean
  taskId?: string
  avisoAt?: string
}

/** Web: sem notificação local; o aviso fica na tarefa e o servidor manda por push. Inscreve o navegador. */
/** Site: o adiar do remédio fica com o push do servidor */
export async function adiarRemedio(_input: { medId: number; nome: string; minutos: number }): Promise<Date | null>
{
  return null
}

export async function cancelarRemedioAdiado(_medId: number): Promise<void>
{
}

export async function ensureAvisoPermission(): Promise<boolean>
{
  const { registerExpoPushAsync } = await import('./pushRegister')
  const res = await registerExpoPushAsync(true)
  return res.ok
}

export async function testarAvisoEmUmMinuto(): Promise<boolean>
{
  return false
}

export type AvisosAgendados = { permissao: string; total: number; tarefas: number; blocos: number; ritmo: number }

export async function contarAvisosAgendados(): Promise<AvisosAgendados>
{
  const permissao = typeof Notification !== 'undefined' ? Notification.permission : 'denied'
  return { permissao: permissao === 'default' ? 'undetermined' : permissao, total: 0, tarefas: 0, blocos: 0, ritmo: 0 }
}

export async function syncTaskAvisos(_items: TaskAviso[]): Promise<void>
{
}
