import { View } from 'react-native'
import {
  buildFinanceCoachTips,
  projectionMessage,
  computeSaldoDisponivel,
  formatBRL,
  monthExpenseTotal,
  monthIncomeTotal,
} from '@simply-life/shared'
import { Text, SectionHeader } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useMonthProjection } from './FinanceForecastCards'
import { BudgetRuleCard } from './BudgetRuleCard'
import { useWebDesk } from '../dashboard/web/webBox'
import { useFinanceDeskGrid } from './desk/deskLayout'

export function FinanceCoachCards()
{
  const { space, colors } = useTheme()
  const desk = useWebDesk()
  const deskGrid = useFinanceDeskGrid()
  const txs = useDataStore((s) => s.finance)
  const cash = useDataStore((s) => s.cashAccount)
  const fixas = useDataStore((s) => s.contasFixas)
  const bills = useDataStore((s) => s.contasAPagar)
  const pos = computeSaldoDisponivel(cash, txs, fixas)
  const income = monthIncomeTotal(txs)
  const spent = monthExpenseTotal(txs)
  // mesma conta da Carteira: fixas a vencer, faturas, salário previsto e gasto do dia a dia
  const projection = useMonthProjection()
  const tips = buildFinanceCoachTips({
    disponivel: pos.disponivel,
    spent,
    income,
    openBills: bills.filter((b) => b.status === 'aberta').length,
  })
  const toneColor =
    projection.tom === 'apertado'
      ? colors.attention
      : projection.tom === 'atencao'
        ? colors.finance
        : colors.health
  const toneLabel =
    projection.tom === 'tranquilo'
      ? 'Tranquilo'
      : projection.tom === 'atencao'
        ? 'Atenção'
        : 'Apertado'

  return (
    <View style={desk ? deskGrid.grid : { gap: space.md }}>
      <View style={{ gap: space.sm, paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
        <SectionHeader title="Leitura do mês" />
        {tips.length === 0 ? (
          <Text variant="body" muted>
            Caixa estável.
          </Text>
        ) : (
          tips.map((t, idx) => (
            <View
              key={t.id}
              style={{
                gap: 4,
                paddingTop: idx > 0 ? 8 : 0,
                borderTopWidth: idx > 0 ? 1 : 0,
                borderTopColor: colors.hairline,
              }}
            >
              <Text variant="bodyStrong">{t.title}</Text>
              <Text variant="caption" muted>{t.body}</Text>
            </View>
          ))
        )}
      </View>

      <View style={{ gap: space.sm, paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12 }}>
          <Text variant="section">Fim do mês</Text>
          <Text variant="caption" color={toneColor} style={{ fontFamily: 'Lexend_500Medium' }}>
            {toneLabel}
          </Text>
        </View>
        <Text variant="hero" style={{ fontVariant: ['tabular-nums'] }}>
          {projection.sobra >= 0 ? formatBRL(projection.sobra) : `-${formatBRL(Math.abs(projection.sobra))}`}
        </Text>
        <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
          {projectionMessage(projection, formatBRL)}
        </Text>
        <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
          Média diária {formatBRL(projection.mediaDiaria)} · faltam {projection.diasRestantes} dias
        </Text>
      </View>

      {/* regra de orçamento sobre as categorias reais, com percentuais da pessoa */}
      <BudgetRuleCard />
    </View>
  )
}
