import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  MUNDO_JANELA_PADRAO,
  addDaysIso,
  avisoSemana,
  agendaDoPeriodo,
  fixedMeds,
  formatBRL,
  medDayState,
  mondayOfIso,
  resumoDia,
  todayIso,
} from '@simply-life/shared'
import { Icon, PrimaryButton, Screen, Text } from '../src/ui'
import { StackHeader } from '../src/components/layout/StackHeader'
import { useTheme } from '../src/theme/ThemeProvider'
import { last7Iso, useBodyWeekStore } from '../src/store/bodyWeekStore'
import { useDataStore } from '../src/store/dataStore'
import { mergeMedicamentosExtras, useHealthExtrasStore } from '../src/store/healthExtrasStore'
import { useMeuMundoStore } from '../src/store/meuMundoStore'
import { useMundoEvents } from '../src/hooks/useMundoEvents'
import { useAjeitarAgenda } from '../src/hooks/useAjeitarAgenda'
import { currentMonthProjection, hydrateProjectionStores } from '../src/lib/monthProjection'
import { ROUTES } from '../src/lib/routes'
import { useLifePatterns } from '../src/hooks/useLifePatterns'

const DIAS = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado']

/** Domingo à noite (ou qualquer dia): como foi a semana e o que vem, com "Ajeitar a semana". */
export default function SemanaScreen()
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const tasks = useDataStore((s) => s.tasks)
  const medicamentos = useDataStore((s) => s.medicamentos) ?? []
  const sleepHours = useBodyWeekStore((s) => s.sleepHours)
  const hydrateBody = useBodyWeekStore((s) => s.hydrate)
  const medMeta = useHealthExtrasStore((s) => s.medMeta)
  const medLogsByDay = useHealthExtrasStore((s) => s.medLogsByDay)
  const hydrateHealth = useHealthExtrasStore((s) => s.hydrate)
  const blocos = useMeuMundoStore((s) => s.blocos)
  const marcas = useMeuMundoStore((s) => s.marcas)
  const loaded = useMeuMundoStore((s) => s.loaded)
  const hydrate = useMeuMundoStore((s) => s.hydrate)
  const { ajeitar: ajeitarDias, desfazer, podeDesfazer } = useAjeitarAgenda()
  const events = useMundoEvents()
  const { patterns, loading } = useLifePatterns()
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() =>
  {
    if (!loaded) void hydrate()
    hydrateBody()
    void hydrateHealth()
    void hydrateProjectionStores()
  }, [loaded, hydrate, hydrateBody, hydrateHealth])

  const hoje = todayIso()
  // domingo olha para a semana que começa amanhã
  const segunda = new Date(`${hoje}T12:00:00`).getDay() === 0 ? addDaysIso(hoje, 1) : mondayOfIso(hoje)
  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => addDaysIso(segunda, i)), [segunda])
  const ocorrencias = useMemo(
    () => agendaDoPeriodo(blocos, marcas, tasks ?? [], addDaysIso(segunda, -7), addDaysIso(segunda, 6)),
    [blocos, marcas, tasks, segunda],
  )
  const texto = useMemo(
    () => avisoSemana(segunda, { tarefas: tasks ?? [], ocorrencias, descoberta: loading ? null : patterns[0]?.text ?? null }),
    [segunda, tasks, ocorrencias, loading, patterns],
  )
  const porDia = useMemo(() => dias.map((dia) =>
  {
    const r = resumoDia(dia, ocorrencias.filter((o) => o.dia === dia && o.status !== 'feito'), events, MUNDO_JANELA_PADRAO)
    return { dia, total: r.total, conflitos: r.conflitos }
  }), [dias, ocorrencias, events])
  const temFlex = ocorrencias.some((o) => o.dia >= hoje && o.status == null && o.bloco.tipo === 'flexivel')

  const proj = currentMonthProjection()
  const sleepValues = last7Iso().map((d) => sleepHours[d]).filter((v): v is number => v != null && v > 0)
  const sleepAvg = sleepValues.length > 0
    ? (sleepValues.reduce((a, b) => a + b, 0) / sleepValues.length).toFixed(1).replace('.', ',')
    : null
  const medsFixed = fixedMeds(mergeMedicamentosExtras(medicamentos, medMeta))
  const logsHoje = medLogsByDay[hoje] ?? []
  const medsTaken = medsFixed.filter((m) => medDayState(m, logsHoje, hoje).status === 'tomado').length

  const ajeitar = async () =>
  {
    setBusy(true)
    const n = await ajeitarDias(dias)
    setBusy(false)
    setNotice(n
      ? `${n} ${n === 1 ? 'item encaixado' : 'itens encaixados'} nos horários livres da semana.`
      : 'Semana em ordem. Nada precisou mudar.')
  }

  return (
    <Screen scroll tabBarInset={false}>
      <StackHeader title="Sua semana" subtitle={`${Number(segunda.slice(8))}/${segunda.slice(5, 7)} a ${Number(dias[6].slice(8))}/${dias[6].slice(5, 7)}`} />
      <View style={{ gap: space.lg }}>
        <Text variant="body">{texto ?? 'Semana sem itens marcados ainda.'}</Text>

        <View>
          {porDia.map((d) => (
            <View
              key={d.dia}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space.sm,
                minHeight: 48,
                borderTopWidth: StyleSheet.hairlineWidth,
                borderTopColor: colors.hairline,
              }}
            >
              <Text variant="bodyStrong" style={{ width: 96 }}>{DIAS[new Date(`${d.dia}T12:00:00`).getDay()]}</Text>
              <Text variant="body" muted style={{ flex: 1, fontVariant: ['tabular-nums'] }}>
                {d.total ? `${d.total} ${d.total === 1 ? 'item' : 'itens'}` : 'livre'}
              </Text>
              {d.conflitos ? (
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                  <Icon name="git-compare-outline" size={16} color={colors.inkMuted} />
                  <Text variant="caption" muted>{d.conflitos === 1 ? '1 conflito' : `${d.conflitos} conflitos`}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>

        <View style={{ gap: 8, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.hairline }}>
          <Text variant="caption" muted>Carteira e Saúde na semana</Text>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
            <Text variant="body">Ritmo livre na Carteira</Text>
            <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
              {formatBRL(Math.max(0, proj.porDia))}/dia
            </Text>
          </View>
          {sleepAvg ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text variant="body">Média de sono (7 dias)</Text>
              <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                {sleepAvg}h
              </Text>
            </View>
          ) : null}
          {medsFixed.length > 0 ? (
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' }}>
              <Text variant="body">Medicação hoje</Text>
              <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                {medsTaken}/{medsFixed.length}
              </Text>
            </View>
          ) : null}
          {!loading && patterns[0]?.text ? (
            <Text variant="caption" muted>{patterns[0].text}</Text>
          ) : null}
        </View>

        {notice ? <Text variant="caption" muted>{notice}</Text> : null}
        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            gap: 20,
            paddingTop: space.sm,
            borderTopWidth: 1,
            borderTopColor: colors.hairline,
          }}
        >
          {temFlex ? (
            <PrimaryButton label="Ajeitar a semana" variant="link" size="sm" disabled={busy} onPress={() => void ajeitar()} />
          ) : null}
          {podeDesfazer ? (
            <PrimaryButton label="Desfazer" variant="link" size="sm" onPress={() => { void desfazer(); setNotice('') }} />
          ) : null}
          <PrimaryButton
            label="Ver no Meu Mundo"
            variant="link"
            size="sm"
            onPress={() => router.push(ROUTES.mundo)}
          />
        </View>
      </View>
    </Screen>
  )
}
