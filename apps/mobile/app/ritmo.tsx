import { useEffect, useMemo, useState } from 'react'
import { Pressable, Share, View } from 'react-native'
import { useRouter } from 'expo-router'
import { Icon } from '../src/ui/Icon'
import {
  DAY_PLAN_MODE_COPY,
  addDaysIso,
  buildRhythmReport,
  formatMinutesPt,
  localTodayIso,
  rhythmReportToText,
} from '@simply-life/shared'
import { Screen, Text } from '../src/ui'
import { CrisisSupportCard } from '../src/components/health/CrisisSupportCard'
import { RhythmColumns, RhythmLine, StatTile } from '../src/components/rhythm/RhythmCharts'
import { useTheme } from '../src/theme/ThemeProvider'
import { useAuthStore } from '../src/store/authStore'
import { useDataStore } from '../src/store/dataStore'
import { usePlanLogStore } from '../src/store/planLogStore'
import { useBoardReplanStore } from '../src/store/boardReplanStore'
import { fetchDecisionEvents } from '../src/lib/sync/decisionLog'
import { safeBack } from '../src/lib/safeBack'

const MOVE_KINDS = new Set(['rescued_overdue', 'deferred_load', 'pulled_forward'])

/** Meu ritmo: plano da noite × feito e humor em seções planas (sem cartões elevados nem persona de IA). */
export default function RhythmScreen()
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const isGuest = useAuthStore((s) => s.isGuest)
  const tasks = useDataStore((s) => s.tasks) ?? []
  const humor = useDataStore((s) => s.humor) ?? []
  const source = useDataStore((s) => s.source)
  const refreshAll = useDataStore((s) => s.refreshAll)
  const plans = usePlanLogStore((s) => s.plans)
  const completions = usePlanLogStore((s) => s.completions)
  const worries = usePlanLogStore((s) => s.worries)
  const resolveWorry = usePlanLogStore((s) => s.resolveWorry)
  const hydrateLog = usePlanLogStore((s) => s.hydrate)
  const lastBatch = useBoardReplanStore((s) => s.lastBatch)
  const [days, setDays] = useState<7 | 28>(7)
  const [remoteMoves, setRemoteMoves] = useState<number | null>(null)
  const [doneMetric, setDoneMetric] = useState<'tarefas' | 'tempo'>('tarefas')

  useEffect(() =>
  {
    void hydrateLog()
    if (source === 'idle') void refreshAll({ isGuest })
  }, [hydrateLog, source, refreshAll, isGuest])

  useEffect(() =>
  {
    if (isGuest) return
    const since = new Date(`${addDaysIso(localTodayIso(), -(days - 1))}T00:00:00`).toISOString()
    void fetchDecisionEvents(since, 500).then((ev) =>
      setRemoteMoves(ev.filter((e) => MOVE_KINDS.has(e.kind) && !e.undone_at).length))
  }, [days, isGuest])

  const localMoves = lastBatch ? lastBatch.moves.length - lastBatch.undone.length : 0
  const report = useMemo(
    () => buildRhythmReport({ plans, completions, tasks, humor, axelMoves: remoteMoves ?? localMoves, days }),
    [plans, completions, tasks, humor, remoteMoves, localMoves, days],
  )
  const openWorries = worries.filter((w) => !w.resolved)
  const t = report.totals
  const labelOf = (iso: string, label: string) => (days === 7 ? label : `${iso.slice(8, 10)}`)

  const secao = {
    gap: space.sm,
    paddingTop: space.md,
    borderTopWidth: 1,
    borderTopColor: colors.hairline,
  } as const

  return (
    <Screen scroll tabBarInset={false}>
      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: space.sm,
          paddingBottom: space.sm,
          marginBottom: space.md,
          borderBottomWidth: 1,
          borderBottomColor: colors.hairline,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Voltar"
            onPress={() => safeBack(router, '/(tabs)')}
            hitSlop={8}
            style={({ pressed }) => ({
              width: 44,
              height: 44,
              marginLeft: -10,
              alignItems: 'center',
              justifyContent: 'center',
              opacity: pressed ? 0.6 : 1,
            })}
          >
            <Icon name="chevron-back" size={22} color={colors.ink} />
          </Pressable>
          <Text variant="section">Meu ritmo</Text>
        </View>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {([7, 28] as const).map((d) =>
          {
            const ativo = days === d
            return (
              <Pressable
                key={d}
                accessibilityRole="button"
                accessibilityState={{ selected: ativo }}
                onPress={() => setDays(d)}
                style={{
                  minHeight: 40,
                  justifyContent: 'center',
                  borderBottomWidth: ativo ? 2 : 0,
                  borderBottomColor: colors.brandInk,
                }}
              >
                <Text variant="caption" color={ativo ? colors.ink : colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                  {d === 7 ? '7 dias' : '28 dias'}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      <View style={{ gap: space.lg, paddingBottom: space.xl }}>
        {report.care.level !== 'none' ? (
          <View style={{ gap: space.sm, paddingBottom: space.sm, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
            <Text variant="body">{report.care.text}</Text>
            {report.care.level === 'concern' ? <CrisisSupportCard compact /> : null}
          </View>
        ) : null}

        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <StatTile label="Noites planejadas" value={`${t.nightsPlanned}`} sub={`de ${report.days.length}`} />
          <StatTile
            label="Essenciais feitos"
            value={t.essentials ? `${t.essentialsDone}/${t.essentials}` : '--'}
            sub={t.essentials ? `${Math.round((t.essentialsDone / t.essentials) * 100)}%` : 'sem rotina salva'}
          />
          <StatTile label="Tarefas concluídas" value={`${t.doneCount}`} />
          <StatTile label="Tempo dedicado" value={formatMinutesPt(t.doneMinutes)} />
        </View>

        <View style={secao}>
          <Text variant="section">Planejado × feito</Text>
          <RhythmColumns
            accessibilityLabel="Essenciais planejados e feitos por dia"
            legend={{ value: 'Feitos', track: 'Planejados' }}
            data={report.days.map((d) => ({
              label: labelOf(d.iso, d.label),
              value: d.essentialsDone,
              track: d.essentials,
              detail: d.planned
                ? `${d.label} ${d.iso.slice(8, 10)}/${d.iso.slice(5, 7)} · ${DAY_PLAN_MODE_COPY[d.mode!].label}: ${d.essentialsDone} de ${d.essentials}`
                : `${d.label} ${d.iso.slice(8, 10)}/${d.iso.slice(5, 7)} · sem rotina`,
            }))}
          />
        </View>

        <View style={secao}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="section">Concluído por dia</Text>
            <View style={{ flexDirection: 'row', gap: 14 }}>
              {(['tarefas', 'tempo'] as const).map((m) =>
              {
                const ativo = doneMetric === m
                return (
                  <Pressable
                    key={m}
                    accessibilityRole="button"
                    accessibilityState={{ selected: ativo }}
                    onPress={() => setDoneMetric(m)}
                    style={{
                      minHeight: 36,
                      justifyContent: 'center',
                      borderBottomWidth: ativo ? 2 : 0,
                      borderBottomColor: colors.brandInk,
                    }}
                  >
                    <Text variant="caption" color={ativo ? colors.ink : colors.inkMuted}>
                      {m === 'tarefas' ? 'Tarefas' : 'Tempo'}
                    </Text>
                  </Pressable>
                )
              })}
            </View>
          </View>
          <RhythmColumns
            accessibilityLabel={doneMetric === 'tarefas' ? 'Tarefas concluídas por dia' : 'Tempo dedicado por dia'}
            formatTick={doneMetric === 'tempo' ? (v) => (v >= 60 ? `${Math.round(v / 60)}h` : `${v}`) : undefined}
            data={report.days.map((d) => ({
              label: labelOf(d.iso, d.label),
              value: doneMetric === 'tarefas' ? d.doneCount : d.doneMinutes,
              detail: `${d.label} ${d.iso.slice(8, 10)}/${d.iso.slice(5, 7)} · ${d.doneCount} ${d.doneCount === 1 ? 'tarefa' : 'tarefas'} · ${formatMinutesPt(d.doneMinutes)}`,
            }))}
          />
        </View>

        <View style={secao}>
          <Text variant="section">Humor</Text>
          <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
            Escala de 1 a 5{report.moodAvg != null ? ` · média ${report.moodAvg.toFixed(1).replace('.', ',')}` : ''}
          </Text>
          <RhythmLine
            accessibilityLabel="Humor por dia, de 1 a 5"
            data={report.days.map((d) => ({
              label: labelOf(d.iso, d.label),
              value: d.mood,
              detail: `${d.label} ${d.iso.slice(8, 10)}/${d.iso.slice(5, 7)} · ${d.mood != null ? `humor ${String(d.mood).replace('.', ',')}` : 'sem registro'}`,
            }))}
          />
        </View>

        {report.insights.length ? (
          <View style={secao}>
            <Text variant="section">Resumo do período</Text>
            {report.insights.map((i) => (
              <Text key={i} variant="body" style={{ fontSize: 14 }}>
                · {i}
              </Text>
            ))}
          </View>
        ) : null}

        {openWorries.length ? (
          <View style={secao}>
            <Text variant="section">Pendências estacionadas</Text>
            {openWorries.slice(0, 8).map((w) => (
              <View key={w.id} style={{ flexDirection: 'row', gap: 8, alignItems: 'center', minHeight: 40 }}>
                <Text variant="body" style={{ flex: 1, fontSize: 14 }}>· {w.text}</Text>
                <Pressable onPress={() => resolveWorry(w.id)} accessibilityRole="button" hitSlop={8}>
                  <Text variant="caption" color={colors.brandInk}>Arquivar</Text>
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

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
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/planejar-amanha')}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text variant="label" color={colors.brandInk}>Rotina de amanhã</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => void Share.share({ message: rhythmReportToText(report), title: 'Meu ritmo' })}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text variant="label" color={colors.inkMuted}>Compartilhar resumo</Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  )
}
