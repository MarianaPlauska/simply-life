import { useEffect, useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  AGUA_META_COPOS,
  AGUA_ML_POR_COPO,
  anosDisponiveisRetrospectiva,
  calcularRetrospectivaAno,
  formatBRL,
  type FinanceTx,
  type HumorRegistro,
} from '@simply-life/shared'
import { EmptyState, PrimaryButton, Screen, SectionHeader, SubNavTabs, Text } from '../src/ui'
import { StackHeader } from '../src/components/layout/StackHeader'
import { useTheme } from '../src/theme/ThemeProvider'
import { useDataStore } from '../src/store/dataStore'
import { useAuthStore } from '../src/store/authStore'
import { actionIsos, useActivityStore } from '../src/store/activityStore'
import { useWorkoutStore } from '../src/store/workoutStore'
import { useHabitTrackStore } from '../src/store/habitTrackStore'
import { useCategoryMetaStore } from '../src/store/categoryMetaStore'
import { useSectionNavStore } from '../src/store/sectionNavStore'
import { useWebDesk } from '../src/components/dashboard/web/webBox'
import { supabaseConfigured } from '../src/lib/supabase'
import { fetchDespesasAno } from '../src/lib/sync/finance'
import { fetchHumorAno } from '../src/lib/sync/humor'
import { fetchHabitHistory, type HabitDayValue } from '../src/lib/sync/habitHistorico'

function dataCurta(iso: string): string
{
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`
}

/**
 * Retrospectiva do ano: dinheiro (entradas, saídas, mês mais caro, categorias, maior gasto),
 * tarefas concluídas e saúde/hábitos.
 * Visual plano estilo app Android bancário: Roboto, tabular-nums e divisórias 1px, sem caixas.
 */
export default function RetrospectivaScreen()
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const desk = useWebDesk()
  const anoAtual = new Date().getFullYear()
  const isGuest = useAuthStore((s) => s.isGuest)

  const localFinance = useDataStore((s) => s.finance)
  const tasks = useDataStore((s) => s.tasks)
  const localHumor = useDataStore((s) => s.humor)
  const habits = useDataStore((s) => s.habits)
  const days = useActivityStore((s) => s.days)
  const workouts = useWorkoutStore((s) => s.sessions)
  const habitTracks = useHabitTrackStore((s) => s.habits)
  const hydrateHabitTracks = useHabitTrackStore((s) => s.hydrate)
  const categoryMap = useCategoryMetaStore((s) => s.map)
  const hydrateCats = useCategoryMetaStore((s) => s.hydrate)

  const [ano, setAno] = useState<number>(anoAtual)
  const [remotoFinance, setRemotoFinance] = useState<FinanceTx[] | null>(null)
  const [remotoHumor, setRemotoHumor] = useState<HumorRegistro[] | null>(null)
  const [aguaAno, setAguaAno] = useState<HabitDayValue[]>([])
  const [carregandoAno, setCarregandoAno] = useState(false)
  const [todosMeses, setTodosMeses] = useState(false)

  useEffect(() =>
  {
    hydrateHabitTracks()
    void hydrateCats()
  }, [hydrateHabitTracks, hydrateCats])

  const diasElo = useMemo(() => actionIsos(days), [days])

  const anos = useMemo(
    () =>
      anosDisponiveisRetrospectiva(
        {
          finance: localFinance,
          tasks,
          humor: localHumor,
          workouts,
          diasElo,
        },
        anoAtual,
      ),
    [localFinance, tasks, localHumor, workouts, diasElo, anoAtual],
  )

  useEffect(() =>
  {
    if (isGuest || !supabaseConfigured)
    {
      setRemotoFinance(null)
      setRemotoHumor(null)
      setAguaAno([])
      return
    }
    let ativo = true
    setCarregandoAno(true)
    Promise.all([
      fetchDespesasAno(ano).catch(() => null),
      fetchHumorAno(ano).catch(() => null),
      fetchHabitHistory('agua', `${ano}-01-01`, `${ano}-12-31`).catch(() => []),
    ])
      .then(([fin, hum, agua]) =>
      {
        if (!ativo) return
        setRemotoFinance(fin)
        setRemotoHumor(hum)
        setAguaAno(agua)
      })
      .finally(() =>
      {
        if (ativo) setCarregandoAno(false)
      })
    return () =>
    {
      ativo = false
    }
  }, [ano, isGuest])

  const categoryLabels = useMemo(() =>
  {
    const out: Record<string, string> = {}
    for (const [id, meta] of Object.entries(categoryMap))
    {
      if (meta?.label) out[id] = meta.label
    }
    return out
  }, [categoryMap])

  const aguaHabit = habits.find((h) => h.tipo === 'agua')
  const mlPorCopo = aguaHabit?.mlPorCopo ?? AGUA_ML_POR_COPO
  const metaAguaCopos = aguaHabit?.metaDiaria ?? AGUA_META_COPOS

  const resumo = useMemo(
    () =>
      calcularRetrospectivaAno({
        ano,
        finance: remotoFinance ?? localFinance,
        tasks,
        humor: remotoHumor ?? localHumor,
        workouts,
        diasElo,
        aguaPorDia: aguaAno,
        mlPorCopo,
        metaAguaCopos,
        trilhasHabitos: habitTracks,
        categoryLabels,
      }),
    [
      ano,
      remotoFinance,
      localFinance,
      tasks,
      remotoHumor,
      localHumor,
      workouts,
      diasElo,
      aguaAno,
      mlPorCopo,
      metaAguaCopos,
      habitTracks,
      categoryLabels,
    ],
  )

  const irPlanejar = () =>
  {
    useSectionNavStore.getState().setActive('financeiro', 'analise')
    if (desk)
    {
      router.push('/(tabs)/financeiro' as never)
    }
    else
    {
      router.push('/financas/coach' as never)
    }
  }

  const mesesVisiveis = useMemo(() =>
  {
    const comMovimento = resumo.dinheiro.meses.filter((m) => m.entrou > 0 || m.saiu > 0)
    if (todosMeses || comMovimento.length === 0) return resumo.dinheiro.meses
    return comMovimento
  }, [resumo.dinheiro.meses, todosMeses])

  const maiorMovimentoMes = useMemo(
    () => Math.max(1, ...resumo.dinheiro.meses.map((m) => Math.max(m.entrou, m.saiu))),
    [resumo.dinheiro.meses],
  )

  return (
    <Screen scroll tabBarInset={false}>
      <StackHeader
        title={`Seu ano · ${ano}`}
        subtitle={carregandoAno ? 'Atualizando dados do ano...' : undefined}
      />

      <View style={{ gap: space.lg, paddingBottom: space.xl }}>
        {anos.length > 1 ? (
          <SubNavTabs
            variant="line"
            accent="finance"
            tabs={anos.map((a) => ({ id: String(a), label: String(a) }))}
            value={String(ano)}
            onChange={(id) => setAno(Number(id))}
          />
        ) : null}

        {!resumo.temDados && !carregandoAno ? (
          <EmptyState
            icon="calendar-outline"
            title={`Sem registros em ${ano}`}
            body="Conforme você anotar gastos, concluir tarefas e cuidar da rotina, o resumo do ano aparece aqui."
          />
        ) : (
          <>
            {/* ── 1. DINHEIRO NO ANO ──────────────────────────────────────── */}
            <View
              style={{
                gap: space.md,
                paddingBottom: space.lg,
                borderBottomWidth: 1,
                borderBottomColor: colors.hairline,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
                <Text variant="section">Dinheiro em {ano}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Planejar o próximo mês"
                  onPress={irPlanejar}
                  style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}
                >
                  <Text variant="label" color={colors.brandInk}>
                    Planejar mês
                  </Text>
                </Pressable>
              </View>

              <View style={{ gap: 2 }}>
                <Text variant="micro" muted>Resultado do ano</Text>
                <Text
                  variant="title"
                  color={resumo.dinheiro.saldo < 0 ? colors.danger : colors.ink}
                  style={{ fontVariant: ['tabular-nums'] }}
                >
                  {resumo.dinheiro.saldo >= 0
                    ? `+${formatBRL(resumo.dinheiro.saldo)}`
                    : `-${formatBRL(Math.abs(resumo.dinheiro.saldo))}`}
                </Text>
                {resumo.dinheiro.taxaGuardadaPct != null ? (
                  <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                    {resumo.dinheiro.taxaGuardadaPct >= 0
                      ? `${resumo.dinheiro.taxaGuardadaPct}% do que entrou ficou guardado`
                      : `Gastos superaram as entradas em ${Math.abs(resumo.dinheiro.taxaGuardadaPct)}%`}
                  </Text>
                ) : null}
              </View>

              <View style={{ flexDirection: 'row', gap: 16 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="micro" muted>Entrou no ano</Text>
                  <Text variant="bodyStrong" color={colors.health} style={{ fontVariant: ['tabular-nums'] }}>
                    {formatBRL(resumo.dinheiro.entrou)}
                  </Text>
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text variant="micro" muted>Saiu no ano</Text>
                  <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                    {formatBRL(resumo.dinheiro.saiu)}
                  </Text>
                </View>
              </View>

              {/* Destaques financeiros em linhas planas */}
              <View>
                {resumo.dinheiro.mesMaisCaro ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      minHeight: 44,
                      paddingVertical: 8,
                      borderTopWidth: 1,
                      borderTopColor: colors.hairline,
                    }}
                  >
                    <Text variant="body" muted>Mês mais caro</Text>
                    <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                      {resumo.dinheiro.mesMaisCaro.nome} · {formatBRL(resumo.dinheiro.mesMaisCaro.valor)}
                    </Text>
                  </View>
                ) : null}

                {resumo.dinheiro.mesMelhorSaldo ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      minHeight: 44,
                      paddingVertical: 8,
                      borderTopWidth: 1,
                      borderTopColor: colors.hairline,
                    }}
                  >
                    <Text variant="body" muted>Melhor sobra</Text>
                    <Text variant="bodyStrong" color={colors.health} style={{ fontVariant: ['tabular-nums'] }}>
                      {resumo.dinheiro.mesMelhorSaldo.nome} · +{formatBRL(resumo.dinheiro.mesMelhorSaldo.saldo)}
                    </Text>
                  </View>
                ) : null}

                {resumo.dinheiro.maiorGasto ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 12,
                      minHeight: 44,
                      paddingVertical: 8,
                      borderTopWidth: 1,
                      borderTopColor: colors.hairline,
                    }}
                  >
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text variant="body" muted>Maior gasto</Text>
                      <Text variant="micro" muted numberOfLines={1}>
                        {resumo.dinheiro.maiorGasto.titulo} · {dataCurta(resumo.dinheiro.maiorGasto.data)}
                      </Text>
                    </View>
                    <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                      {formatBRL(resumo.dinheiro.maiorGasto.valor)}
                    </Text>
                  </View>
                ) : null}
              </View>

              {/* Categorias do ano */}
              {resumo.dinheiro.categorias.length > 0 ? (
                <View style={{ gap: 4, paddingTop: 4 }}>
                  <Text variant="bodyStrong">Para onde foi o dinheiro</Text>
                  {resumo.dinheiro.categorias.map((c, idx) => (
                    <View
                      key={c.categoria}
                      style={{
                        gap: 6,
                        paddingVertical: 8,
                        borderTopWidth: idx > 0 ? 1 : 0,
                        borderTopColor: colors.hairline,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                        <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>{c.label}</Text>
                        <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                          {formatBRL(c.valor)}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                        <View style={{ flex: 1, height: 4, backgroundColor: colors.hairline }}>
                          <View
                            style={{
                              width: `${Math.min(100, Math.max(2, Math.round(c.pct * 100)))}%`,
                              height: '100%',
                              backgroundColor: idx === 0 ? colors.brandInk : colors.finance,
                            }}
                          />
                        </View>
                        <Text variant="micro" muted style={{ fontVariant: ['tabular-nums'], minWidth: 74, textAlign: 'right' }}>
                          {Math.round(c.pct * 100)}% · {c.quantidade}x
                        </Text>
                      </View>
                    </View>
                  ))}
                </View>
              ) : null}

              {/* Mês a mês */}
              {resumo.dinheiro.lancamentos > 0 ? (
                <View style={{ gap: 4, paddingTop: 4 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <Text variant="bodyStrong">Mês a mês</Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => setTodosMeses((v) => !v)}
                      style={{ minHeight: 44, justifyContent: 'center' }}
                    >
                      <Text variant="label" muted>
                        {todosMeses ? 'Só com movimento' : 'Ver 12 meses'}
                      </Text>
                    </Pressable>
                  </View>
                  {mesesVisiveis.map((m, idx) =>
                  {
                    const pctSaiu = Math.round((m.saiu / maiorMovimentoMes) * 100)
                    return (
                      <View
                        key={m.chave}
                        style={{
                          gap: 4,
                          paddingVertical: 8,
                          borderTopWidth: idx > 0 ? 1 : 0,
                          borderTopColor: colors.hairline,
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                          <Text variant="body">{m.nome}</Text>
                          <Text
                            variant="bodyStrong"
                            color={m.saldo < 0 ? colors.danger : m.saldo > 0 ? colors.health : colors.inkMuted}
                            style={{ fontVariant: ['tabular-nums'] }}
                          >
                            {m.saldo > 0 ? `+${formatBRL(m.saldo)}` : m.saldo < 0 ? `-${formatBRL(Math.abs(m.saldo))}` : formatBRL(0)}
                          </Text>
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                          <Text variant="micro" muted style={{ fontVariant: ['tabular-nums'] }}>
                            Entrou {formatBRL(m.entrou)} · Saiu {formatBRL(m.saiu)}
                          </Text>
                          <Text variant="micro" muted style={{ fontVariant: ['tabular-nums'] }}>
                            {pctSaiu}% do pico
                          </Text>
                        </View>
                      </View>
                    )
                  })}
                </View>
              ) : null}
            </View>

            {/* ── 2. TAREFAS NO ANO ───────────────────────────────────────── */}
            <View
              style={{
                gap: space.sm,
                paddingBottom: space.lg,
                borderBottomWidth: 1,
                borderBottomColor: colors.hairline,
              }}
            >
              <SectionHeader title={`Tarefas em ${ano}`} />
              <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
                <View style={{ flex: 1, minWidth: 100, gap: 2 }}>
                  <Text variant="micro" muted>Concluídas</Text>
                  <Text variant="hero" style={{ fontVariant: ['tabular-nums'] }}>
                    {resumo.tarefas.concluidas}
                  </Text>
                </View>
                <View style={{ flex: 1, minWidth: 100, gap: 2 }}>
                  <Text variant="micro" muted>Tempo estimado</Text>
                  <Text variant="hero" style={{ fontVariant: ['tabular-nums'] }}>
                    {resumo.tarefas.horasConcluidas} h
                  </Text>
                </View>
                <View style={{ flex: 1, minWidth: 100, gap: 2 }}>
                  <Text variant="micro" muted>Prioridade alta</Text>
                  <Text variant="hero" style={{ fontVariant: ['tabular-nums'] }}>
                    {resumo.tarefas.prioridadeAltaConcluidas}
                  </Text>
                </View>
              </View>
              {resumo.tarefas.mesMaisProdutivo ? (
                <View
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    minHeight: 44,
                    paddingTop: 8,
                    borderTopWidth: 1,
                    borderTopColor: colors.hairline,
                  }}
                >
                  <Text variant="body" muted>Mês com mais entregas</Text>
                  <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                    {resumo.tarefas.mesMaisProdutivo.nome} · {resumo.tarefas.mesMaisProdutivo.concluidas} tarefas
                  </Text>
                </View>
              ) : null}
            </View>

            {/* ── 3. SAÚDE E HÁBITOS NO ANO ───────────────────────────────── */}
            <View style={{ gap: space.sm }}>
              <SectionHeader title={`Saúde e constância em ${ano}`} />
              <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
                <View style={{ flex: 1, minWidth: 100, gap: 2 }}>
                  <Text variant="micro" muted>Dias presentes</Text>
                  <Text variant="hero" style={{ fontVariant: ['tabular-nums'] }}>
                    {resumo.saude.diasAtivos}
                  </Text>
                </View>
                <View style={{ flex: 1, minWidth: 100, gap: 2 }}>
                  <Text variant="micro" muted>Maior sequência</Text>
                  <Text variant="hero" style={{ fontVariant: ['tabular-nums'] }}>
                    {resumo.saude.maiorSequencia} d
                  </Text>
                </View>
                <View style={{ flex: 1, minWidth: 100, gap: 2 }}>
                  <Text variant="micro" muted>Treinos feitos</Text>
                  <Text variant="hero" style={{ fontVariant: ['tabular-nums'] }}>
                    {resumo.saude.treinos}
                  </Text>
                </View>
              </View>

              <View>
                {resumo.saude.litrosAgua > 0 ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      minHeight: 44,
                      paddingVertical: 8,
                      borderTopWidth: 1,
                      borderTopColor: colors.hairline,
                    }}
                  >
                    <Text variant="body" muted>Água registrada</Text>
                    <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                      {resumo.saude.litrosAgua.toLocaleString('pt-BR')} L · {resumo.saude.diasMetaAgua} dias na meta
                    </Text>
                  </View>
                ) : null}

                {resumo.saude.humorMedio != null ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      minHeight: 44,
                      paddingVertical: 8,
                      borderTopWidth: 1,
                      borderTopColor: colors.hairline,
                    }}
                  >
                    <Text variant="body" muted>Humor médio ({resumo.saude.registrosHumor} registros)</Text>
                    <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                      {resumo.saude.humorMedio.toLocaleString('pt-BR')} / 5 · {resumo.saude.humorRotulo}
                    </Text>
                  </View>
                ) : null}

                {resumo.saude.principaisHabitos.map((h) => (
                  <View
                    key={h.titulo}
                    style={{
                      flexDirection: 'row',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      minHeight: 44,
                      paddingVertical: 8,
                      borderTopWidth: 1,
                      borderTopColor: colors.hairline,
                    }}
                  >
                    <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>{h.titulo}</Text>
                    <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                      {h.dias} {h.dias === 1 ? 'dia' : 'dias'}
                    </Text>
                  </View>
                ))}
              </View>

              <View style={{ paddingTop: space.sm }}>
                <PrimaryButton
                  label="Abrir planejamento financeiro"
                  variant="ghost"
                  onPress={irPlanejar}
                />
              </View>
            </View>
          </>
        )}
      </View>
    </Screen>
  )
}
