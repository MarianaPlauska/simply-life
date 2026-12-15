import { useMemo, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import {
  cashExpenseTotal,
  creditExpenseTotal,
  formatBRL,
  monthDailyExpenseSeries,
  monthDailyIncomeSeries,
  monthDateFromOffset,
  monthExpenseTotal,
  monthIncomeTotal,
  rankCategoriesBySpend,
  txsInCalendarMonth,
} from '@simply-life/shared'
import {
  EmptyState,
  FinanceDonut,
  SectionHeader,
  Text,
} from '../../ui'
import { ExpenseSparkline } from '../../ui/ExpenseSparkline'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useCategoryMetaStore } from '../../store/categoryMetaStore'
import { colorMapFromMeta, labelMapFromMeta } from '../../lib/categoryMeta'
import { useWorkspace } from '../../layout/useWorkspace'
import { useWebDesk } from '../dashboard/web/webBox'
import { WEB_DISPLAY_FONT } from '../dashboard/web/webTypography'
import { useFinanceDeskGrid } from './desk/deskLayout'
import { DeskPanelHeader } from './desk/DeskPanelHeader'
import { FinanceCategoryList } from './desk/FinanceCategoryList'

const MONTH_OFFSETS = [0, 1, 2, 3, 4, 5]

function monthChipLabel(offset: number): string
{
  const d = monthDateFromOffset(offset)
  const label = d.toLocaleDateString('pt-BR', { month: 'short', year: '2-digit' })
  return label.replace('.', '')
}

/** Relatório mensal: receita, caixa, crédito e categorias em blocos planos. */
export function FinanceMonthReport()
{
  const { colors, space, radius, chart } = useTheme()
  const { isDesktop } = useWorkspace()
  const desk = useWebDesk()
  const deskGrid = useFinanceDeskGrid()
  const txs = useDataStore((s) => s.finance)
  const catMap = useCategoryMetaStore((s) => s.map)
  const [offset, setOffset] = useState(0)
  const ref = useMemo(() => monthDateFromOffset(offset), [offset])
  const monthTxs = useMemo(() => txsInCalendarMonth(txs, ref), [txs, ref])
  const receitas = monthIncomeTotal(monthTxs)
  const gastos = monthExpenseTotal(monthTxs)
  const naConta = cashExpenseTotal(monthTxs)
  const noCartao = creditExpenseTotal(monthTxs)
  const saldoMes = receitas - naConta
  const series = useMemo(() => monthDailyExpenseSeries(monthTxs, ref), [monthTxs, ref])
  const incomeSeries = useMemo(() => monthDailyIncomeSeries(monthTxs, ref), [monthTxs, ref])
  const ranking = useMemo(
    () => rankCategoriesBySpend(monthTxs, colorMapFromMeta(catMap), chart, labelMapFromMeta(catMap)),
    [monthTxs, catMap, chart],
  )
  const max = ranking[0]?.total ?? 1
  const donutSegments = ranking.map((r) => ({
    color: r.color,
    value: r.total,
    label: r.label,
  }))
  const pctReceita = receitas > 0 ? Math.round((naConta / receitas) * 100) : 0
  const monthTitle = ref.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })

  const monthTabs = (
    <View style={{ borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {MONTH_OFFSETS.map((n) =>
          {
            const active = offset === n
            return (
              <Pressable
                key={n}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => setOffset(n)}
                style={{
                  minHeight: 44,
                  justifyContent: 'center',
                  borderBottomWidth: 2,
                  borderBottomColor: active ? colors.finance : 'transparent',
                  marginBottom: -1,
                }}
              >
                <Text
                  variant="label"
                  color={active ? colors.ink : colors.inkMuted}
                  style={{ fontFamily: active ? 'Lexend_500Medium' : 'Lexend_400Regular', fontVariant: ['tabular-nums'] }}
                >
                  {n === 0 ? 'Este mês' : monthChipLabel(n)}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </ScrollView>
    </View>
  )

  if (desk)
  {
    const stat = (label: string, value: string, color: string) => (
      <View style={{ gap: 2 }}>
        <Text variant="caption" muted>{label}</Text>
        <Text style={{ fontFamily: WEB_DISPLAY_FONT, fontSize: 28, lineHeight: 36, color, fontVariant: ['tabular-nums'] }}>
          {value}
        </Text>
      </View>
    )
    return (
      <View style={{ gap: 16 }}>
        {monthTabs}
        <View style={deskGrid.grid}>
          <View style={[deskGrid.span2, { gap: 16, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.hairline }]}>
            <DeskPanelHeader title="Relatório do mês" subtitle={monthTitle} />
            <View style={{ flexDirection: 'row', columnGap: 48, rowGap: 12, flexWrap: 'wrap' }}>
              {stat('Receitas', formatBRL(receitas), colors.health)}
              {stat('Saiu da conta', formatBRL(naConta), colors.ink)}
              {stat('No cartão', formatBRL(noCartao), colors.ink)}
              {stat('Saldo do mês', formatBRL(saldoMes), saldoMes >= 0 ? colors.health : colors.danger)}
            </View>
            <View style={{ gap: 6 }}>
              <View style={{ height: 6, borderRadius: radius.pill, backgroundColor: colors.hairline, overflow: 'hidden' }}>
                <View
                  style={{
                    width: receitas > 0 ? `${Math.min(100, pctReceita)}%` : '0%',
                    height: '100%',
                    backgroundColor: colors.finance,
                  }}
                />
              </View>
              <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                {receitas > 0 ? `${pctReceita}% da receita · ${formatBRL(gastos)} em gastos` : 'Sem receitas neste mês.'}
              </Text>
            </View>
          </View>
          <View style={{ alignItems: 'center', gap: 12, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
            <View style={{ alignSelf: 'stretch' }}>
              <DeskPanelHeader title="Gastos por categoria" />
            </View>
            {ranking.length === 0 ? (
              <EmptyState title="Sem gastos" body="Nenhum gasto neste mês." />
            ) : (
              <FinanceDonut
                segments={donutSegments}
                centerLabel="Gasto total"
                centerValue={formatBRL(gastos)}
                size={200}
                strokeWidth={20}
              />
            )}
          </View>

          <View style={[deskGrid.span2, { gap: 8 }]}>
            <DeskPanelHeader title="Receita e gastos por dia" />
            <ExpenseSparkline
              series={series}
              incomeSeries={incomeSeries}
              height={220}
              color={colors.finance}
              incomeColor={colors.health}
            />
          </View>
          <View>
            <DeskPanelHeader title="Ranking" />
            <FinanceCategoryList rows={ranking} />
          </View>
        </View>
      </View>
    )
  }

  return (
    <View>
      {monthTabs}

      <DashSlice first>
        <SectionHeader title="Relatório do mês" subtitle={monthTitle} />
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="caption" muted>Receitas</Text>
            <Text variant="bodyStrong" color={colors.health} style={{ fontVariant: ['tabular-nums'] }}>
              {formatBRL(receitas)}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 4 }}>
            <Text variant="caption" muted>Saiu da conta</Text>
            <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
              {formatBRL(naConta)}
            </Text>
          </View>
          <View style={{ flex: 1, gap: 4, alignItems: 'flex-end' }}>
            <Text variant="caption" muted>No cartão</Text>
            <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
              {formatBRL(noCartao)}
            </Text>
          </View>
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
              width: receitas > 0 ? `${Math.min(100, pctReceita)}%` : '0%',
              height: '100%',
              backgroundColor: colors.finance,
            }}
          />
        </View>
        <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
          {receitas > 0
            ? `${pctReceita}% da receita · saldo ${formatBRL(saldoMes)}`
            : `Total gasto ${formatBRL(gastos)}`}
        </Text>
      </DashSlice>

      <DashSlice>
        <SectionHeader title="Receita × gastos" />
        <ExpenseSparkline
          series={series}
          incomeSeries={incomeSeries}
          height={96}
          color={colors.finance}
          incomeColor={colors.health}
        />
      </DashSlice>

      <DashSlice>
        <Text variant="caption" muted>Gastos por categoria</Text>
        {ranking.length === 0 ? (
          <Text variant="body" muted>Sem gastos neste mês.</Text>
        ) : (
          <FinanceDonut
            segments={donutSegments}
            centerLabel="Gasto total"
            centerValue={formatBRL(gastos)}
            size={isDesktop ? 200 : 176}
            strokeWidth={20}
          />
        )}
      </DashSlice>

      <DashSlice>
        <SectionHeader title="Ranking" />
        {ranking.length === 0 ? (
          <Text variant="body" muted>Sem gastos neste mês.</Text>
        ) : (
          ranking.map((row) => (
            <View key={row.categoria} style={{ gap: 6 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 }}>
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: row.color,
                    }}
                  />
                  <Text variant="bodyStrong">{row.label}</Text>
                </View>
                <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                  {formatBRL(row.total)} · {row.pct}%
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
                    width: `${Math.round((row.total / max) * 100)}%`,
                    height: '100%',
                    backgroundColor: row.color,
                  }}
                />
              </View>
            </View>
          ))
        )}
      </DashSlice>
    </View>
  )
}

/** Faixa do painel no celular: título e número, sem caixa. */
function DashSlice({ children, first }: { children: ReactNode; first?: boolean })
{
  const { colors, space } = useTheme()
  return (
    <View
      style={{
        gap: space.sm,
        paddingVertical: space.md,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: colors.hairline,
      }}
    >
      {children}
    </View>
  )
}
