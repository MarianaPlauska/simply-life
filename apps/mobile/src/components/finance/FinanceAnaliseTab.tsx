import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import { formatBRL, parseBrlNumber } from '@simply-life/shared'
import {
  Text,
  SectionHeader,
  EmptyState,
  SubNavTabs,
  Field,
  PrimaryButton,
  Icon,
} from '../../ui'
import { confirmDestructive } from '../../lib/confirmDestructive'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useCategoryMetaStore } from '../../store/categoryMetaStore'
import { FinanceGoalWizard } from './FinanceGoalWizard'
import { FinanceCoachCards } from './FinanceCoachCards'
import { FinancePlanningPanel } from './FinancePlanningPanel'
import { FinanceMonthReport } from './FinanceMonthReport'
import { MonthProjectionCard } from './FinanceForecastCards'
import { FoodSpendCard } from '../food/FoodSpendCard'
import { FinanceCareMoney } from './FinanceCareMoney'
import { visibleAnaliseTabs, type AnaliseSubTab } from './financeNav'
import { useModules } from '../../hooks/useModules'
import { useWebDesk } from '../dashboard/web/webBox'
import { WEB_DISPLAY_FONT } from '../dashboard/web/webTypography'
import { useFinanceDeskGrid } from './desk/deskLayout'

type Props = {
  subTab: AnaliseSubTab
  onSubTabChange: (tab: AnaliseSubTab) => void
  /** tela propria de um item (celular): sem as abas */
  hideTabs?: boolean
  /** celular: abre a tela do item tocado na lista */
  onOpenSub?: (tab: AnaliseSubTab) => void
}

export function FinanceAnaliseTab({ subTab, onSubTabChange, hideTabs, onOpenSub }: Props)
{
  const { colors, space, radius } = useTheme()
  const router = useRouter()
  const goals = useDataStore((s) => s.financeGoals)
  const contributeFinanceGoal = useDataStore((s) => s.contributeFinanceGoal)
  const removeFinanceGoal = useDataStore((s) => s.removeFinanceGoal)
  const [goalInput, setGoalInput] = useState<Record<number, string>>({})
  const [goalMsg, setGoalMsg] = useState<string | null>(null)
  const moveGoal = async (id: number, sign: 1 | -1) =>
  {
    const v = parseBrlNumber(goalInput[id] ?? '')
    if (v == null) return setGoalMsg('Digite um valor, ex.: 150')
    const res = await contributeFinanceGoal(id, sign * v)
    setGoalMsg(res.ok ? null : res.error ?? 'Não consegui salvar')
    if (res.ok) setGoalInput({ ...goalInput, [id]: '' })
  }
  const hydrateCats = useCategoryMetaStore((s) => s.hydrate)
  const desk = useWebDesk()
  const deskGrid = useFinanceDeskGrid()
  const subTabs = visibleAnaliseTabs(useModules().on)
  const shown = subTabs.some((t) => t.id === subTab) ? subTab : (subTabs[0]?.id ?? subTab)
  useEffect(() =>
  {
    if (shown !== subTab) onSubTabChange(shown)
  }, [shown, subTab, onSubTabChange])

  useEffect(() =>
  {
    void hydrateCats()
  }, [hydrateCats])

  const analiseIcon = (id: AnaliseSubTab) =>
    id === 'visao-geral' ? 'analytics' as const
      : id === 'orcamentos' ? 'wallet' as const
        : id === 'metas' ? 'flag' as const
          : 'trending-up' as const

  // celular: linhas planas nativas separadas por 1px, ícone monocromático sem caixa
  if (!desk && !hideTabs)
  {
    return (
      <View>
        {subTabs.map((t, idx) =>
        {
          const title = t.id === 'visao-geral' ? 'Visão do mês' : t.label
          return (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={title}
              onPress={() => onOpenSub?.(t.id)}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 12,
                minHeight: 56,
                paddingVertical: 10,
                borderTopWidth: idx > 0 ? 1 : 0,
                borderTopColor: colors.hairline,
                opacity: pressed ? 0.65 : 1,
              })}
            >
              <Icon name={analiseIcon(t.id)} size={20} weight="regular" color={colors.inkMuted} />
              <Text variant="body" style={{ flex: 1 }}>
                {title}
              </Text>
              <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
            </Pressable>
          )
        })}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Seu ano"
          onPress={() => router.push('/retrospectiva' as never)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 56,
            paddingVertical: 10,
            borderTopWidth: 1,
            borderTopColor: colors.hairline,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name="calendar-outline" size={20} weight="regular" color={colors.inkMuted} />
          <Text variant="body" style={{ flex: 1 }}>
            Seu ano
          </Text>
          <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
        </Pressable>
      </View>
    )
  }

  return (
    <View style={{ gap: space.md }}>
      {hideTabs ? null : (
        <SubNavTabs
          variant="line"
          tabs={subTabs}
          value={subTab}
          onChange={onSubTabChange}
          accent="finance"
        />
      )}

      {subTab === 'visao-geral' && (
        <View style={{ alignSelf: 'flex-start' }}>
          <PrimaryButton
            label="Ver retrospectiva do ano"
            variant="link"
            size="sm"
            icon="calendar-outline"
            onPress={() => router.push('/retrospectiva' as never)}
          />
        </View>
      )}
      {subTab === 'visao-geral' && <MonthProjectionCard />}
      {subTab === 'visao-geral' && <FinanceMonthReport />}
      {subTab === 'visao-geral' && <FoodSpendCard />}
      {subTab === 'visao-geral' && <FinanceCareMoney />}

      {subTab === 'orcamentos' && <FinancePlanningPanel />}

      {subTab === 'metas' && desk && (
        // computador: metas planas separadas por divisória 1px
        <View style={{ gap: 16 }}>
          <View style={deskGrid.grid}>
            {goals.map((goal) =>
            {
              const pct = goal.meta > 0 ? Math.min(100, Math.round((goal.atual / goal.meta) * 100)) : 0
              return (
                <View key={goal.id} style={{ gap: 12, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
                  <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
                    <Text variant="section" numberOfLines={1} style={{ flex: 1, fontSize: 19, lineHeight: 26 }}>{goal.titulo}</Text>
                    <Text style={{ fontFamily: WEB_DISPLAY_FONT, fontSize: 28, lineHeight: 36, color: colors.ink, fontVariant: ['tabular-nums'] }}>{pct}%</Text>
                  </View>
                  <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: colors.hairline, overflow: 'hidden' }}>
                    <View style={{ width: `${pct}%`, height: '100%', backgroundColor: colors.finance }} />
                  </View>
                  <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                    {formatBRL(goal.atual)} de {formatBRL(goal.meta)}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}>
                    <View style={{ flex: 1 }}>
                      <Field
                        label="Valor"
                        placeholder="Ex.: 150"
                        keyboardType="decimal-pad"
                        value={goalInput[goal.id] ?? ''}
                        onChangeText={(v) => setGoalInput({ ...goalInput, [goal.id]: v })}
                        style={{ minHeight: 44 }}
                      />
                    </View>
                    <PrimaryButton label="Guardar" size="sm" onPress={() => void moveGoal(goal.id, 1)} style={{ minWidth: 0, alignSelf: 'flex-end' }} />
                    <PrimaryButton label="Retirar" size="sm" variant="ghost" onPress={() => void moveGoal(goal.id, -1)} style={{ minWidth: 0, alignSelf: 'flex-end' }} />
                  </View>
                  <PrimaryButton
                    label="Apagar meta"
                    size="sm"
                    variant="link"
                    style={{ alignSelf: 'flex-start' }}
                    onPress={() => confirmDestructive('Apagar meta', `"${goal.titulo}" será removida.`, () => void removeFinanceGoal(goal.id))}
                  />
                </View>
              )
            })}
            <View style={{ paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
              <FinanceGoalWizard />
            </View>
          </View>
          {goalMsg ? <Text variant="caption" color={colors.danger}>{goalMsg}</Text> : null}
        </View>
      )}

      {subTab === 'metas' && !desk && (
        <View style={{ gap: space.md }}>
          <SectionHeader title="Metas financeiras" />
          {goals.length === 0 ? (
            <EmptyState title="Sem metas" body="Crie a primeira meta abaixo." />
          ) : (
            goals.map((goal, idx) =>
            {
              const pct = goal.meta > 0 ? Math.min(100, Math.round((goal.atual / goal.meta) * 100)) : 0
              return (
                <View
                  key={goal.id}
                  style={{
                    gap: 8,
                    paddingTop: idx > 0 ? space.md : 0,
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: colors.hairline,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                    <Text variant="bodyStrong" style={{ flex: 1 }}>{goal.titulo}</Text>
                    <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                      {formatBRL(goal.atual)} / {formatBRL(goal.meta)}
                    </Text>
                  </View>
                  <View
                    style={{
                      height: 6,
                      borderRadius: radius.pill,
                      backgroundColor: colors.hairline,
                      overflow: 'hidden',
                    }}
                  >
                    <View
                      style={{
                        width: `${pct}%`,
                        height: '100%',
                        backgroundColor: colors.finance,
                      }}
                    />
                  </View>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
                    <View style={{ flex: 1 }}>
                      <Field
                        label="Valor"
                        placeholder="Ex.: 150"
                        keyboardType="decimal-pad"
                        value={goalInput[goal.id] ?? ''}
                        onChangeText={(v) => setGoalInput({ ...goalInput, [goal.id]: v })}
                      />
                    </View>
                    <PrimaryButton label="Guardar" size="sm" onPress={() => void moveGoal(goal.id, 1)} />
                    <PrimaryButton label="Retirar" size="sm" variant="ghost" onPress={() => void moveGoal(goal.id, -1)} />
                  </View>
                  <PrimaryButton
                    label="Apagar meta"
                    size="sm"
                    variant="link"
                    onPress={() => confirmDestructive('Apagar meta', `"${goal.titulo}" será removida.`, () => void removeFinanceGoal(goal.id))}
                  />
                </View>
              )
            })
          )}
          {goalMsg ? <Text variant="caption" color={colors.danger}>{goalMsg}</Text> : null}
        </View>
      )}

      {subTab === 'metas' && !desk ? <FinanceGoalWizard collapsed={goals.length > 0} /> : null}

      {subTab === 'coach' && <FinanceCoachCards />}
    </View>
  )
}
