import { useEffect, useState } from 'react'
import { Platform, Pressable, View } from 'react-native'
import {
  fixedMeds,
  formatMedMinutes,
  historicoDeDoses,
  localTodayIso,
  medDayState,
  medsRefillAlerts,
  resumoDoHistorico,
  type Medicamento,
} from '@simply-life/shared'
import { Text } from '../../ui'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useAuthStore } from '../../store/authStore'
import { mergeMedicamentosExtras, useHealthExtrasStore } from '../../store/healthExtrasStore'
import { adiarRemedio, cancelarRemedioAdiado } from '../../lib/pushNotifications'


const NUM = { fontVariant: ['tabular-nums' as const] }
const DIA_LETRA = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S']
const ADIAR_MIN = 30

function horaMin(h: string): number
{
  const [a, b] = h.split(':').map(Number)
  return (a || 0) * 60 + (b || 0)
}

/**
 * Topo da Saúde: as doses de hoje com Tomei e Adiar, o remédio que está acabando
 * e os últimos 7 dias. Some quando não há remédio de horário fixo.
 */
export function RemediosDeHoje()
{
  const { colors, space } = useTheme()
  const isGuest = useAuthStore((s) => s.isGuest)
  const rawMeds = useDataStore((s) => s.medicamentos)
  const toggleMedicamento = useDataStore((s) => s.toggleMedicamento)
  const addTask = useDataStore((s) => s.addTask)
  const tasks = useDataStore((s) => s.tasks)
  const hydrate = useHealthExtrasStore((s) => s.hydrate)
  const medMeta = useHealthExtrasStore((s) => s.medMeta)
  const logsByDay = useHealthExtrasStore((s) => s.medLogsByDay)
  const setMedDayStatus = useHealthExtrasStore((s) => s.setMedDayStatus)
  const [adiados, setAdiados] = useState<Record<number, Date>>({})

  useEffect(() =>
  {
    void hydrate()
  }, [hydrate])

  const hoje = localTodayIso()
  const merged = mergeMedicamentosExtras(rawMeds, medMeta)
  const fixos = fixedMeds(merged).sort((a, b) => horaMin(a.horario) - horaMin(b.horario))
  if (!fixos.length) return null

  const logsHoje = logsByDay[hoje] ?? []
  const estados = fixos.map((m) => ({ med: m, st: medDayState(m, logsHoje, hoje) }))
  const tomadas = estados.filter((e) => e.st.status === 'tomado').length
  const acabando = medsRefillAlerts(merged)
  const historico = historicoDeDoses(fixos.map((m) => m.id), logsByDay, hoje)
  const resumo = resumoDoHistorico(historico)
  const agoraMin = new Date().getHours() * 60 + new Date().getMinutes()

  const tomar = (med: Medicamento, tomado: boolean) =>
  {
    if (med.tomado !== !tomado) void toggleMedicamento(med.id, isGuest)
    setMedDayStatus(med.id, tomado ? 'pendente' : 'tomado')
    if (!tomado)
    {
      void cancelarRemedioAdiado(med.id)
      setAdiados((a) =>
      {
        const { [med.id]: _, ...resto } = a
        return resto
      })
    }
  }

  const adiar = async (med: Medicamento) =>
  {
    const at = await adiarRemedio({ medId: med.id, nome: med.nome, minutos: ADIAR_MIN })
    if (at) setAdiados((a) => ({ ...a, [med.id]: at }))
  }

  return (
    <View style={{ gap: 2, marginBottom: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <Text variant="caption" color={colors.inkMuted}>Remédios de hoje</Text>
        <Text variant="caption" color={colors.inkMuted} style={NUM}>{tomadas} de {fixos.length}</Text>
      </View>

      {estados.map(({ med, st }) =>
      {
        const tomado = st.status === 'tomado'
        const pulado = st.status === 'pulado'
        const adiado = adiados[med.id]
        const atrasado = !tomado && !pulado && !adiado && horaMin(med.horario) < agoraMin - 30
        const detalhe = tomado
          ? `Tomado${st.tomadoEmMinutos != null ? ` às ${formatMedMinutes(st.tomadoEmMinutos)}` : ''}`
          : pulado
            ? 'Pulado hoje'
            : adiado
              ? `Adiado para ${formatMedMinutes(adiado.getHours() * 60 + adiado.getMinutes())}`
              : med.horario
        return (
          <View key={med.id} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: tomado }}
              accessibilityLabel={tomado ? `${med.nome} tomado. Desmarcar` : `Tomei ${med.nome}`}
              onPress={() => tomar(med, tomado)}
              style={{ width: 44, height: 48, justifyContent: 'center' }}
            >
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  borderWidth: 1.5,
                  borderColor: tomado ? colors.done : colors.hairlineStrong,
                  backgroundColor: tomado ? colors.done : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {tomado ? <Icon name="checkmark" size={14} color={colors.canvas} /> : null}
              </View>
            </Pressable>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text variant="body" numberOfLines={1} color={tomado ? colors.inkMuted : colors.ink}>{med.nome}</Text>
              <Text variant="caption" color={atrasado ? colors.danger : colors.inkMuted} style={NUM}>{detalhe}</Text>
            </View>
            {!tomado && !pulado && Platform.OS !== 'web' ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Adiar ${med.nome} ${ADIAR_MIN} minutos`}
                onPress={() => void adiar(med)}
                hitSlop={6}
                style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
              >
                <Text variant="caption" color={colors.brandInk}>Adiar {ADIAR_MIN} min</Text>
              </Pressable>
            ) : null}
          </View>
        )
      })}

      {acabando.map((a) =>
      {
        const jaTem = tasks.some((t) => t.status !== 'done' && t.titulo === a.tarefaTitulo)
        return (
          <View key={a.med.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 48, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.attention, marginLeft: 8, marginRight: 22 }} />
            <Text variant="body" style={{ flex: 1 }} numberOfLines={2}>
              {a.diasRestantes === 0 ? `${a.med.nome} acabou` : `${a.med.nome} acaba em ${a.diasRestantes} ${a.diasRestantes === 1 ? 'dia' : 'dias'}`}
            </Text>
            {jaTem ? (
              <Text variant="caption" color={colors.inkMuted}>Na lista</Text>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => void addTask(a.tarefaTitulo, isGuest, undefined, { dataVencimento: hoje })}
                hitSlop={6}
                style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center' }}
              >
                <Text variant="caption" color={colors.brandInk}>Pôr na lista</Text>
              </Pressable>
            )}
          </View>
        )
      })}

      {resumo.esperadas > 0 ? (
        <View style={{ gap: 8, paddingTop: 12 }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
            <Text variant="caption" color={colors.inkMuted}>Últimos 7 dias</Text>
            <Text variant="caption" color={colors.inkMuted} style={NUM}>
              {resumo.tomadas} de {resumo.esperadas} doses{resumo.esquecidas ? ` · ${resumo.esquecidas} esquecida${resumo.esquecidas === 1 ? '' : 's'}` : ''}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 6 }} accessibilityLabel={`Últimos 7 dias: ${resumo.tomadas} de ${resumo.esperadas} doses tomadas`}>
            {historico.map((d) =>
            {
              const semRegistro = d.esquecidas == null
              const pct = d.esperadas ? d.tomadas / d.esperadas : 0
              const [y, m, dd] = d.dia.split('-').map(Number)
              return (
                <View key={d.dia} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                  <View style={{ width: '100%', height: 28, borderRadius: 4, backgroundColor: colors.fill, justifyContent: 'flex-end', overflow: 'hidden' }}>
                    {semRegistro ? null : (
                      <View style={{ height: `${Math.round(pct * 100)}%`, backgroundColor: d.esquecidas ? colors.attention : colors.done }} />
                    )}
                  </View>
                  <Text variant="micro" color={colors.inkFaint}>{DIA_LETRA[new Date(y, m - 1, dd).getDay()]}</Text>
                </View>
              )
            })}
          </View>
        </View>
      ) : null}
    </View>
  )
}
