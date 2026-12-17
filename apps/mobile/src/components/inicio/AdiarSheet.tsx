import { useEffect, useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import {
  addDaysIso,
  adiarTarefa,
  DIAS_ADIAR_SEM_DATA,
  localTodayIso,
  MOTIVOS_ADIAR,
  type MobileTask,
} from '@simply-life/shared'
import { CloseButton, PrimaryButton, Text } from '../../ui'
import { Modal } from '../../ui/Modal'
import { DateField } from '../../ui/DateField'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuthStore } from '../../store/authStore'
import { useDataStore } from '../../store/dataStore'

function diaHumano(iso: string): string
{
  const d = new Date(`${iso}T12:00:00`)
  const semana = d.toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '')
  return `${semana} ${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

function Opcao({ label, ativo, onPress }: { label: string; ativo: boolean; onPress: () => void })
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: ativo }}
      onPress={onPress}
      style={{
        minHeight: 44,
        paddingHorizontal: 4,
        justifyContent: 'center',
        borderBottomWidth: 2,
        borderBottomColor: ativo ? colors.axel : 'transparent',
      }}
    >
      <Text variant="caption" color={ativo ? colors.ink : colors.inkMuted}>{label}</Text>
    </Pressable>
  )
}

/** Adiar pede o porquê; a data é opcional e, sem ela, a tarefa volta em 2 dias. */
export function AdiarSheet({ task, onClose }: { task: MobileTask | null; onClose: () => void })
{
  const { colors, space } = useTheme()
  const isGuest = useAuthStore((s) => s.isGuest)
  const patchTask = useDataStore((s) => s.patchTask)
  const patchTaskNotes = useDataStore((s) => s.patchTaskNotes)
  const [motivo, setMotivo] = useState<string | null>(null)
  const [outro, setOutro] = useState('')
  const [data, setData] = useState<string | null>(null)
  const [erro, setErro] = useState<string | null>(null)
  const hoje = localTodayIso()
  const amanha = addDaysIso(hoje, 1)
  const semana = addDaysIso(hoje, 7)

  useEffect(() =>
  {
    setMotivo(null)
    setOutro('')
    setData(null)
    setErro(null)
  }, [task?.id])

  const confirmar = () =>
  {
    if (!task) return
    const r = adiarTarefa({ hoje, motivo: outro.trim() || motivo || '', data, notas: task.anotacao })
    if (!r.ok)
    {
      setErro(r.erro)
      return
    }
    patchTaskNotes(task.id, r.anotacao)
    void patchTask(task.id, { dataVencimento: r.dataVencimento }, isGuest)
    onClose()
  }

  const volta = data ?? addDaysIso(hoje, DIAS_ADIAR_SEM_DATA)

  return (
    <Modal visible={task != null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay }}>
        <Pressable
          accessibilityLabel="Fechar adiar"
          onPress={onClose}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
        />
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{
            flexGrow: 0,
            width: '100%',
            maxWidth: 560,
            maxHeight: '88%',
            alignSelf: 'center',
            backgroundColor: colors.elevated,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
          }}
          contentContainerStyle={{ padding: space.lg, paddingBottom: space.xl, gap: space.md }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="section">Adiar</Text>
              <Text variant="caption" color={colors.inkMuted} numberOfLines={2}>{task?.titulo}</Text>
            </View>
            <CloseButton onPress={onClose} label="Fechar" />
          </View>

          <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
            <Text variant="bodyStrong">Por quê?</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 16 }}>
              {MOTIVOS_ADIAR.map((m) => (
                <Opcao
                  key={m}
                  label={m}
                  ativo={!outro.trim() && motivo === m}
                  onPress={() =>
                  {
                    setMotivo(m)
                    setOutro('')
                    setErro(null)
                  }}
                />
              ))}
            </View>
            <TextInput
              value={outro}
              onChangeText={(v) =>
              {
                setOutro(v)
                setErro(null)
              }}
              placeholder="Ou escreva o motivo"
              placeholderTextColor={colors.inkFaint}
              accessibilityLabel="Motivo para adiar"
              maxLength={140}
              style={{
                minHeight: 44,
                color: colors.ink,
                fontSize: 15,
                borderBottomWidth: 1,
                borderBottomColor: colors.hairline,
              }}
            />
          </View>

          <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
            <Text variant="bodyStrong">Para quando?</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 16 }}>
              <Opcao label="Amanhã" ativo={data === amanha} onPress={() => setData(data === amanha ? null : amanha)} />
              <Opcao label="Próxima semana" ativo={data === semana} onPress={() => setData(data === semana ? null : semana)} />
              <View style={{ width: 120, marginLeft: 'auto' }}>
                <DateField
                  linha
                  label="Outra data"
                  value={data ?? ''}
                  min={amanha}
                  onChange={(iso) =>
                  {
                    setData(iso || null)
                    setErro(null)
                  }}
                />
              </View>
            </View>
            <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
              {data ? `Volta ${diaHumano(volta)}.` : `Sem data, volta em ${DIAS_ADIAR_SEM_DATA} dias (${diaHumano(volta)}).`}
            </Text>
          </View>

          {erro ? <Text variant="caption" color={colors.danger}>{erro}</Text> : null}
          <PrimaryButton label="Adiar" onPress={confirmar} />
        </ScrollView>
      </View>
    </Modal>
  )
}
