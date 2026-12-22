import { useState } from 'react'
import { View } from 'react-native'
import {
  formatBRL,
  formatDayPt,
  localTodayIso,
  FINANCE_CATEGORY_LABELS,
  type FinanceCategory,
} from '@simply-life/shared'
import { Text, PrimaryButton, Field } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useAuthStore } from '../../store/authStore'
import { normalizeFinanceTitle } from '../../lib/financeTxLabel'
import { ExpenseCategoryChips } from './ExpenseCategoryChips'
import { DateField } from '../../ui/DateField'
import { useWebDesk } from '../dashboard/web/webBox'
import { useFinanceDeskGrid } from './desk/deskLayout'
import { DeskPanelHeader } from './desk/DeskPanelHeader'
import { FinanceTxTable } from './desk/FinanceTxTable'
import { FinanceTxEditSheet } from './FinanceTxEditSheet'

/** Planilha tabular simplificada (native) / edição linha a linha em layout plano. */
export function FinanceSpreadsheetPane()
{
  const { colors, space } = useTheme()
  const txs = useDataStore((s) => s.finance)
  const importFinanceRows = useDataStore((s) => s.importFinanceRows)
  const isGuest = useAuthStore((s) => s.isGuest)
  const [desc, setDesc] = useState('')
  const [valor, setValor] = useState('')
  const [data, setData] = useState(() => localTodayIso())
  const [tipo, setTipo] = useState<'despesa' | 'receita'>('despesa')
  const [categoria, setCategoria] = useState<FinanceCategory>('outros')
  const [msg, setMsg] = useState('')
  const desk = useWebDesk()
  const deskGrid = useFinanceDeskGrid()
  const [editingTx, setEditingTx] = useState<string | null>(null)

  const addRow = async () =>
  {
    const v = Number(valor.replace(',', '.'))
    if (!desc.trim() || !Number.isFinite(v) || v <= 0)
    {
      setMsg('Informe descrição e valor')
      return
    }
    await importFinanceRows(
      [{ descricao: desc.trim(), valor: v, tipo, data, categoria }],
      isGuest,
      { dedupe: false },
    )
    setDesc('')
    setValor('')
    setCategoria('outros')
    setMsg('Linha adicionada')
  }

  const form = (
    <>
      <Field label="Descrição" value={desc} onChangeText={setDesc} />
      <Field
        label="Valor"
        keyboardType="decimal-pad"
        value={valor}
        onChangeText={setValor}
      />
      <DateField label="Data" value={data} onChange={setData} />
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <PrimaryButton
          label="Despesa"
          size="sm"
          variant={tipo === 'despesa' ? 'primary' : 'ghost'}
          onPress={() => setTipo('despesa')}
          style={{ flex: 1 }}
        />
        <PrimaryButton
          label="Receita"
          size="sm"
          variant={tipo === 'receita' ? 'primary' : 'ghost'}
          onPress={() => setTipo('receita')}
          style={{ flex: 1 }}
        />
      </View>
      {tipo === 'despesa' ? (
        <ExpenseCategoryChips value={categoria} onChange={setCategoria} />
      ) : null}
      <PrimaryButton label="Incluir na planilha" onPress={() => void addRow()} />
      {msg ? (
        <Text variant="caption" color={colors.brandInk}>
          {msg}
        </Text>
      ) : null}
    </>
  )

  if (desk)
  {
    return (
      <View style={deskGrid.grid}>
        <View style={{ gap: space.sm }}>
          <DeskPanelHeader title="Nova linha" />
          {form}
        </View>
        <View style={deskGrid.span2}>
          <DeskPanelHeader title="Lançamentos" subtitle={`${Math.min(txs.length, 40)} mais recentes`} />
          <FinanceTxTable rows={txs.slice(0, 40)} onPress={setEditingTx} />
        </View>
        <FinanceTxEditSheet txId={editingTx} onClose={() => setEditingTx(null)} />
      </View>
    )
  }

  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.sm, paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
        <Text variant="section">Nova linha</Text>
        {form}
      </View>
      <View style={{ gap: 4 }}>
        <Text variant="section">Lançamentos</Text>
        {txs.slice(0, 40).map((t, idx) =>
        {
          const isIncome = t.tipo === 'receita'
          const valorTexto = t.valor > 0 ? `${isIncome ? '+' : '-'}${formatBRL(t.valor)}` : 'Sem valor'
          return (
            <View
              key={t.id}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                minHeight: 56,
                paddingVertical: 10,
                borderTopWidth: idx > 0 ? 1 : 0,
                borderTopColor: colors.hairline,
              }}
            >
              <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                <Text variant="body" numberOfLines={1} style={{ fontFamily: 'Lexend_500Medium' }}>
                  {normalizeFinanceTitle(t.titulo)}
                </Text>
                <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                  {t.data ? formatDayPt(t.data.slice(0, 10)) : ''} · {FINANCE_CATEGORY_LABELS[t.categoria] ?? t.categoria}
                </Text>
              </View>
              <Text
                variant="body"
                color={t.valor <= 0 ? colors.inkMuted : isIncome ? colors.health : colors.ink}
                style={{ fontFamily: 'Lexend_500Medium', fontVariant: ['tabular-nums'] }}
              >
                {valorTexto}
              </Text>
            </View>
          )
        })}
      </View>
    </View>
  )
}
