import { useEffect, useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import { PrimaryButton, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useFocusStore } from '../../store/focusStore'
import { lerDiario, salvarDiaNoDiario } from '../../lib/diarioLocal'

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
  const [salvo, setSalvo] = useState('')
  const [value, setValue] = useState('')
  const [acabouDeSalvar, setAcabouDeSalvar] = useState(false)

  useEffect(() =>
  {
    const atual = lerDiario()[dayIso] ?? ''
    setSalvo(atual)
    setValue(atual)
    setAcabouDeSalvar(false)
  }, [dayIso])

  const mudou = value.trim() !== salvo.trim()

  const salvar = () =>
  {
    salvarDiaNoDiario(dayIso, value)
    setSalvo(value.trim())
    setValue(value.trim())
    setAcabouDeSalvar(true)
  }

  return (
    <View style={{ gap: 8 }}>
      <TextInput
        value={value}
        onChangeText={(next) =>
        {
          setValue(next)
          setAcabouDeSalvar(false)
        }}
        placeholder="Nota deste dia"
        placeholderTextColor={colors.inkFaint}
        multiline
        style={{
          minHeight: 44,
          paddingVertical: 10,
          borderBottomWidth: 1,
          borderBottomColor: colors.hairlineStrong,
          color: colors.ink,
          fontSize: 16,
        }}
      />
      {mudou ? (
        <View style={{ alignSelf: 'flex-end' }}>
          <PrimaryButton label="Salvar" size="sm" onPress={salvar} />
        </View>
      ) : acabouDeSalvar ? (
        <Text variant="caption" color={colors.inkMuted} style={{ alignSelf: 'flex-end' }}>
          Salvo
        </Text>
      ) : null}
    </View>
  )
}
