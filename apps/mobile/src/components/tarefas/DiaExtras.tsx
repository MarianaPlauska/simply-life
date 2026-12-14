import { useEffect, useState } from 'react'
import { Pressable, TextInput } from 'react-native'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useFocusStore } from '../../store/focusStore'
import { persistStorage } from '../../lib/persistStorage'

const NOTAS = 'sunfy-day-notes'

function lerNotas(): Record<string, string>
{
  try
  {
    const raw = persistStorage.getItem(NOTAS)
    if (!raw) return {}
    const parsed = JSON.parse(raw) as unknown
    if (!parsed || typeof parsed !== 'object') return {}
    const out: Record<string, string> = {}
    for (const [key, value] of Object.entries(parsed))
    {
      if (typeof value === 'string') out[key] = value
    }
    return out
  }
  catch
  {
    return {}
  }
}

function relogio(sec: number): string
{
  const s = Math.max(0, sec)
  const m = Math.floor(s / 60)
  const r = s % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}

/** Contagem do bloco. Coral só enquanto corre. */
export function TimerToque({ taskId, minutes }: { taskId: string; minutes: number })
{
  const { colors } = useTheme()
  const running = useFocusStore((s) => s.running && s.targetTaskId === taskId)
  const remaining = useFocusStore((s) => (s.targetTaskId === taskId ? s.remainingSec : 0))
  const start = useFocusStore((s) => s.start)
  const pause = useFocusStore((s) => s.pause)

  useEffect(() =>
  {
    if (!running) return
    const id = setInterval(() => useFocusStore.getState().tick(), 1000)
    return () => clearInterval(id)
  }, [running])

  const sec = running ? remaining : minutes * 60

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={running ? 'Pausar timer' : 'Iniciar timer'}
      onPress={() =>
      {
        if (running) pause()
        else start(minutes, 'focus', taskId)
      }}
      style={{ minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' }}
    >
      <Text
        variant="caption"
        color={running ? colors.axel : colors.inkMuted}
        style={{ fontVariant: ['tabular-nums'] }}
      >
        {relogio(sec)}
      </Text>
    </Pressable>
  )
}

/** Uma linha por dia, no aparelho. */
export function NotaDoDia({ dayIso }: { dayIso: string })
{
  const { colors } = useTheme()
  const [value, setValue] = useState('')

  useEffect(() =>
  {
    setValue(lerNotas()[dayIso] ?? '')
  }, [dayIso])

  return (
    <TextInput
      value={value}
      onChangeText={(next) =>
      {
        setValue(next)
        const all = lerNotas()
        if (next.trim()) all[dayIso] = next
        else delete all[dayIso]
        persistStorage.setItem(NOTAS, JSON.stringify(all))
      }}
      placeholder="Nota deste dia"
      placeholderTextColor={colors.inkFaint}
      style={{
        minHeight: 48,
        borderRadius: 12,
        paddingHorizontal: 14,
        backgroundColor: colors.fill,
        color: colors.ink,
        fontSize: 16,
      }}
    />
  )
}
