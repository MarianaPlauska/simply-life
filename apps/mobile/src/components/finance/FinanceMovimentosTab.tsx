import { type ReactNode, useMemo, useState } from 'react'
import { Pressable, TextInput, View, type TextStyle } from 'react-native'
import { formatBRL } from '@simply-life/shared'
import {
  SectionHeader,
  PrimaryButton,
  EmptyState,
  SubNavTabs,
  Text,
  Icon,
  SwipeRow,
} from '../../ui'
import { useRouter } from 'expo-router'
import { confirmDestructive } from '../../lib/confirmDestructive'
import { useAuthStore } from '../../store/authStore'
import { useWebDesk } from '../dashboard/web/webBox'
import { WebHoverable } from '../dashboard/web/WebHoverable'
import { webStyle } from '../dashboard/web/webStyle'
import { FinanceTxTable } from './desk/FinanceTxTable'
import { useTheme } from '../../theme/ThemeProvider'
import { useCaptureStore } from '../../store/captureStore'
import { useDataStore } from '../../store/dataStore'
import { FinanceSpreadsheetPane } from './FinanceSpreadsheetPane'
import { FinanceCsvPanel } from './FinanceCsvPanel'
import { FinanceFoldersPane } from './FinanceFoldersPane'
import { MOVIMENTOS_SUB_TABS, type MovimentosSubTab } from './financeNav'
import { financeTxSubtitle, normalizeFinanceTitle } from '../../lib/financeTxLabel'
import { FinanceTxEditSheet } from './FinanceTxEditSheet'

/** quantos lançamentos aparecem de cada vez no celular */
const PAGE = 40

type Props = {
  subTab: MovimentosSubTab
  onSubTabChange: (tab: MovimentosSubTab) => void
  /** Resumo do mês (KPIs), logo abaixo das sub-abas */
  summary?: ReactNode
}

export function FinanceMovimentosTab({ subTab, onSubTabChange, summary }: Props)
{
  const { space, colors } = useTheme()
  const router = useRouter()
  const isGuest = useAuthStore((s) => s.isGuest)
  const removeFinanceTx = useDataStore((s) => s.removeFinanceTx)
  const [limit, setLimit] = useState(PAGE)
  const openCapture = useCaptureStore((s) => s.openCapture)
  const txs = useDataStore((s) => s.finance)
  const [editingTx, setEditingTx] = useState<string | null>(null)
  const rows = useMemo(() => txs.filter((t) => t.tipo === 'despesa' || t.tipo === 'receita'), [txs])
  const desk = useWebDesk()

  if (desk)
  {
    return (
      <FinanceMovimentosDesk
        subTab={subTab}
        onSubTabChange={onSubTabChange}
        summary={summary}
        rows={rows}
        onNewIncome={() => openCapture('expense', null, { studio: true, lancamento: 'receita' })}
        onNewExpense={() => openCapture('expense', null, { studio: true })}
      />
    )
  }

  const shown = rows.slice(0, limit)
  // celular: extrato plano no estilo bancário nativo, separado por divisórias 1px
  return (
    <View style={{ gap: space.md }}>
      {summary}

      <SectionHeader
        title="Lançamentos"
        action={
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Nova receita"
              onPress={() => openCapture('expense', null, { studio: true, lancamento: 'receita' })}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                minHeight: 44,
                opacity: pressed ? 0.65 : 1,
              })}
            >
              <Icon name="add" size={16} weight="regular" color={colors.health} />
              <Text variant="label" color={colors.health} style={{ fontFamily: 'Lexend_500Medium' }}>
                Receita
              </Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Novo gasto"
              onPress={() => openCapture('expense', null, { studio: true })}
              style={({ pressed }) => ({
                flexDirection: 'row',
                alignItems: 'center',
                gap: 4,
                minHeight: 44,
                opacity: pressed ? 0.65 : 1,
              })}
            >
              <Icon name="remove" size={16} weight="regular" color={colors.axel} />
              <Text variant="label" color={colors.axel} style={{ fontFamily: 'Lexend_500Medium' }}>
                Gasto
              </Text>
            </Pressable>
          </View>
        }
      />

      {rows.length === 0 ? (
        <EmptyState
          icon="wallet-outline"
          title="Nenhum lançamento"
          body="Ex.: lanche 8,00 na conta, compra no crédito ou reembolso 75."
        />
      ) : (
        <View>
          {shown.map((t, idx) =>
          {
            const titulo = normalizeFinanceTitle(t.titulo)
            const isIncome = t.tipo === 'receita'
            const valorTexto = t.valor > 0
              ? `${isIncome ? '+' : '-'}${formatBRL(t.valor)}`
              : 'Sem valor'
            return (
              <SwipeRow
                key={t.id}
                bg={colors.canvas}
                right={{
                  label: 'Apagar',
                  icon: 'trash-outline',
                  color: colors.danger,
                  onPress: () =>
                    confirmDestructive('Apagar lançamento?', titulo, () => void removeFinanceTx(t.id, isGuest), 'Apagar'),
                }}
              >
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`${titulo}, ${valorTexto}. Editar`}
                  onPress={() => setEditingTx(t.id)}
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
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text variant="body" numberOfLines={1} style={{ fontFamily: 'Lexend_500Medium' }}>
                      {titulo}
                    </Text>
                    <Text variant="caption" muted numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
                      {financeTxSubtitle(t)}
                    </Text>
                  </View>
                  <Text
                    variant="body"
                    color={t.valor <= 0 ? colors.inkMuted : isIncome ? colors.health : colors.ink}
                    style={{ fontFamily: 'Lexend_500Medium', fontVariant: ['tabular-nums'] }}
                  >
                    {valorTexto}
                  </Text>
                </Pressable>
              </SwipeRow>
            )
          })}
          {rows.length > limit ? (
            <PrimaryButton
              label={`Mostrar mais (${rows.length - limit})`}
              variant="link"
              onPress={() => setLimit(limit + PAGE)}
            />
          ) : null}
        </View>
      )}

      <View style={{ borderTopWidth: 1, borderTopColor: colors.hairline }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Planilha"
          onPress={() => router.push('/financas/planilha' as never)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 52,
            paddingVertical: 10,
            borderBottomWidth: 1,
            borderBottomColor: colors.hairline,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name="grid" size={20} weight="regular" color={colors.inkMuted} />
          <Text variant="body" style={{ flex: 1 }}>
            Planilha
          </Text>
          <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Pastas de gastos"
          onPress={() => router.push('/financas/pastas' as never)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 52,
            paddingVertical: 10,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name="folder" size={20} weight="regular" color={colors.inkMuted} />
          <Text variant="body" style={{ flex: 1 }}>
            Pastas de gastos
          </Text>
          <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
        </Pressable>
      </View>
      <FinanceTxEditSheet txId={editingTx} onClose={() => setEditingTx(null)} />
    </View>
  )
}

type Filtro = 'tudo' | 'despesa' | 'receita'

/** Extrato no computador: números do mês, barra de busca e filtro, e a tabela plana. */
function FinanceMovimentosDesk({
  subTab,
  onSubTabChange,
  summary,
  rows,
  onNewIncome,
  onNewExpense,
}: Props & {
  rows: ReturnType<typeof useDataStore.getState>['finance']
  onNewIncome: () => void
  onNewExpense: () => void
})
{
  const { colors } = useTheme()
  const [editingTx, setEditingTx] = useState<string | null>(null)
  const [filtro, setFiltro] = useState<Filtro>('tudo')
  const [busca, setBusca] = useState('')
  const isTable = subTab === 'diario' || subTab === 'lista'

  const shown = useMemo(() =>
  {
    const q = busca.trim().toLowerCase()
    return rows.filter((t) =>
      (filtro === 'tudo' || t.tipo === filtro)
      && (!q || t.titulo.toLowerCase().includes(q)))
  }, [rows, filtro, busca])

  const filtros: { id: Filtro; label: string }[] = [
    { id: 'tudo', label: 'Tudo' },
    { id: 'despesa', label: 'Gastos' },
    { id: 'receita', label: 'Entradas' },
  ]

  return (
    <View style={{ gap: 16 }}>
      <SubNavTabs
        // "Hoje" no computador vira "Por dia": a tabela agrupa todos os dias
        tabs={MOVIMENTOS_SUB_TABS.map((t) => (t.id === 'diario' ? { ...t, label: 'Por dia' } : t))}
        value={subTab}
        onChange={onSubTabChange}
        accent="finance"
        variant="line"
      />

      {summary}

      <View
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: 16,
          flexWrap: 'wrap',
          paddingBottom: 12,
          borderBottomWidth: 1,
          borderBottomColor: colors.hairline,
        }}
      >
        {isTable ? (
          <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
              {filtros.map((f) =>
              {
                const on = f.id === filtro
                return (
                  <WebHoverable
                    key={f.id}
                    onPress={() => setFiltro(f.id)}
                    accessibilityLabel={`Mostrar ${f.label.toLowerCase()}`}
                    style={(hovered) => webStyle({
                      minHeight: 40,
                      justifyContent: 'center',
                      borderBottomWidth: 2,
                      borderBottomColor: on ? colors.finance : 'transparent',
                      opacity: hovered && !on ? 0.75 : 1,
                      cursor: 'pointer',
                    })}
                  >
                    <Text variant="caption" color={on ? colors.ink : colors.inkMuted} style={{ fontFamily: on ? 'Lexend_500Medium' : 'Lexend_400Regular' }}>
                      {f.label}
                    </Text>
                  </WebHoverable>
                )
              })}
            </View>
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 8,
                height: 40,
                width: 260,
                maxWidth: '100%',
                borderBottomWidth: 1,
                borderBottomColor: colors.hairline,
              }}
            >
              <Icon name="search" size={16} color={colors.inkMuted} />
              <TextInput
                value={busca}
                onChangeText={setBusca}
                placeholder="Buscar lançamento"
                placeholderTextColor={colors.inkFaint}
                accessibilityLabel="Buscar lançamento"
                style={webStyle({
                  flex: 1,
                  minWidth: 0,
                  fontSize: 15,
                  fontFamily: 'Lexend_400Regular',
                  color: colors.ink,
                  outlineStyle: 'none',
                }) as TextStyle}
              />
            </View>
          </>
        ) : null}
        <View style={{ flex: 1 }} />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Nova receita"
          onPress={onNewIncome}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            minHeight: 44,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name="add" size={16} weight="regular" color={colors.health} />
          <Text variant="label" color={colors.health} style={{ fontFamily: 'Lexend_500Medium' }}>
            Receita
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Novo gasto"
          onPress={onNewExpense}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            minHeight: 44,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name="remove" size={16} weight="regular" color={colors.axel} />
          <Text variant="label" color={colors.axel} style={{ fontFamily: 'Lexend_500Medium' }}>
            Gasto
          </Text>
        </Pressable>
      </View>

      {subTab === 'pastas' ? (
        <FinanceFoldersPane />
      ) : subTab === 'planilha' ? (
        <>
          <FinanceSpreadsheetPane />
          <FinanceCsvPanel />
        </>
      ) : (
        <View>
          {rows.length === 0 ? (
            <EmptyState
              title="Nenhum lançamento"
              body="Ex.: lanche 8,00 na conta, compra no crédito ou reembolso 75."
            />
          ) : shown.length === 0 ? (
            <Text variant="caption" muted>Nada encontrado com esse filtro.</Text>
          ) : (
            <FinanceTxTable rows={shown} onPress={setEditingTx} groupByDay={subTab === 'diario'} />
          )}
        </View>
      )}
      <FinanceTxEditSheet txId={editingTx} onClose={() => setEditingTx(null)} />
    </View>
  )
}
