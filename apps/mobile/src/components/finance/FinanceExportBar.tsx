import { useState } from 'react'
import { Pressable, View } from 'react-native'
import {
  cashExpenseTotal,
  creditExpenseTotal,
  formatBRL,
  monthExpenseTotal,
  monthIncomeTotal,
  rankCategoriesBySpend,
  type FinanceTx,
} from '@simply-life/shared'
import { Text, SectionHeader } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useKanbanListsStore } from '../../store/kanbanListsStore'
import {
  exportFinanceCsv,
  exportFinanceExcel,
  exportFinancePdf,
} from '../../lib/shareFinanceExport'
import { friendlyError } from '../../lib/friendlyError'

type Props = {
  txs: FinanceTx[]
  title: string
}

/** Relatório + exportação de uma pasta (ou do extrato inteiro) em bloco plano. */
export function FinanceExportBar({ txs, title }: Props)
{
  const { colors, space } = useTheme()
  const lists = useKanbanListsStore((s) => s.lists)
  const [msg, setMsg] = useState('')
  const receitas = monthIncomeTotal(txs)
  const gastos = monthExpenseTotal(txs)
  const naConta = cashExpenseTotal(txs)
  const noCartao = creditExpenseTotal(txs)
  const top = rankCategoriesBySpend(txs)[0]

  const run = async (kind: 'pdf' | 'xls' | 'csv') =>
  {
    setMsg('')
    try
    {
      const next =
        kind === 'pdf'
          ? await exportFinancePdf(txs, lists, title)
          : kind === 'xls'
            ? await exportFinanceExcel(txs, lists)
            : await exportFinanceCsv(txs, lists)
      setMsg(next)
    }
    catch (e)
    {
      setMsg(friendlyError(e, 'Não foi possível exportar'))
    }
  }

  return (
    <View style={{ gap: space.sm, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.hairline }}>
      <SectionHeader title={title} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="caption" muted>Receita</Text>
          <Text variant="bodyStrong" color={colors.health} style={{ fontVariant: ['tabular-nums'] }}>
            {formatBRL(receitas)}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="caption" muted>Saiu da conta</Text>
          <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
            {formatBRL(naConta)}
          </Text>
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="caption" muted>No cartão</Text>
          <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
            {formatBRL(noCartao)}
          </Text>
        </View>
      </View>
      <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
        Total {formatBRL(gastos)}{top ? ` · maior: ${top.label}` : ''}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20 }}>
        {(['pdf', 'xls', 'csv'] as const).map((kind) => (
          <Pressable
            key={kind}
            accessibilityRole="button"
            onPress={() => void run(kind)}
            style={({ pressed }) => ({ minHeight: 44, justifyContent: 'center', opacity: pressed ? 0.65 : 1 })}
          >
            <Text variant="label" color={colors.brandInk} style={{ fontFamily: 'Lexend_500Medium' }}>
              {kind === 'pdf' ? 'Exportar PDF' : kind === 'xls' ? 'Excel' : 'CSV'}
            </Text>
          </Pressable>
        ))}
      </View>
      {msg ? (
        <Text variant="caption" color={colors.brandInk}>
          {msg}
        </Text>
      ) : null}
    </View>
  )
}
