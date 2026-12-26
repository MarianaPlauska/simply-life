import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Icon } from '../../ui/Icon'
import {
  formatBRL,
  currentMonthLabel,
} from '@simply-life/shared'
import {
  Text,
  SectionHeader,
  PrimaryButton,
  EmptyState,
  PressableScale,
} from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useWorkspace } from '../../layout/useWorkspace'
import { useCaptureStore } from '../../store/captureStore'
import { useDataStore } from '../../store/dataStore'
import { tabBarScreenPadding } from '../../ui/chrome'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { financeTxSubtitle, normalizeFinanceTitle } from '../../lib/financeTxLabel'
import { CardCarousel } from './CardCarousel'
import { FinanceCardDetailSheet } from './FinanceCardDetailSheet'
import { CardInvoiceSpendSheet } from './CardInvoiceSpendSheet'
import { FinanceCardEditSheet } from './FinanceCardEditSheet'
import { FinanceCardLedgerSheet } from './FinanceCardLedgerSheet'
import { FinanceTxEditSheet } from './FinanceTxEditSheet'
import { MonthProjectionCard, SalaryConfirmCard } from './FinanceForecastCards'
import { FinanceBalancePanel } from './FinanceBalancePanel'
import { FinanceMes } from './FinanceMes'
import { useWebDesk } from '../dashboard/web/webBox'
import { useFinanceDeskGrid } from './desk/deskLayout'
import { DeskPanelHeader } from './desk/DeskPanelHeader'
import { FinanceTxTable } from './desk/FinanceTxTable'
type Props = {
  onGoMovimentos: () => void
  onGoCartoes?: () => void
  onGoAnalise?: () => void
  onGoPlanejar?: () => void
  onGoRetrospectiva?: () => void
  cardsFocus: boolean
  onCardsFocusChange: (focus: boolean) => void
}

/**
 * Início da Carteira: saldo, o mês (a pagar e por categoria) e os últimos lançamentos.
 * Cartões abre ao tocar em Cartões.
 */
export function FinanceHomeTab({
  onGoMovimentos,
  onGoCartoes,
  onGoAnalise,
  onGoPlanejar,
  onGoRetrospectiva,
  cardsFocus,
  onCardsFocusChange,
}: Props)
{
  const { colors, space } = useTheme()
  const { showRail, isDesktop, isTabletPortrait, layout } = useWorkspace()
  // tablet deitado: saldo à esquerda, lançamentos à direita
  const duas = layout.colunasInicio === 2
  const desk = useWebDesk()
  const deskGrid = useFinanceDeskGrid()
  const insets = useSafeAreaInsets()
  const [detailId, setDetailId] = useState<string | null>(null)
  const [visibleCardId, setVisibleCardId] = useState<string | null>(null)
  const [sheetMode, setSheetMode] = useState<'invoice' | 'spend' | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [ledgerOpen, setLedgerOpen] = useState(false)
  const [editingTx, setEditingTx] = useState<string | null>(null)
  const openCapture = useCaptureStore((s) => s.openCapture)
  const txs = useDataStore((s) => s.finance)
  const cards = useDataStore((s) => s.financeCards)
  const fabClearance = showRail ? space.md : tabBarScreenPadding(insets.bottom) + space.md
  const primaryCard = cards.find((c) => c.id === visibleCardId) ?? cards[0]
  const detailCard = cards.find((c) => c.id === detailId) ?? null

  const recent = useMemo(
    () => [...txs].sort((a, b) => b.data.localeCompare(a.data)).slice(0, duas ? 10 : isTabletPortrait ? 6 : 3),
    [txs, duas, isTabletPortrait],
  )
  const openEditPrimary = () =>
  {
    if (!primaryCard)
    {
      setCreateOpen(true)
      return
    }
    setVisibleCardId(primaryCard.id)
    setEditOpen(true)
  }

  const sheets = (
    <>
      <FinanceCardDetailSheet
        card={detailCard}
        visible={detailId != null}
        onClose={() => setDetailId(null)}
        onEdit={() =>
        {
          setDetailId(null)
          setEditOpen(true)
        }}
        onSpend={() =>
        {
          setDetailId(null)
          setSheetMode('spend')
        }}
        onLedger={() =>
        {
          setDetailId(null)
          setLedgerOpen(true)
        }}
      />
      <CardInvoiceSpendSheet
        card={primaryCard ?? null}
        mode={sheetMode}
        onClose={() => setSheetMode(null)}
      />
      <FinanceCardEditSheet
        card={primaryCard ?? null}
        mode="edit"
        visible={editOpen}
        onClose={() => setEditOpen(false)}
      />
      <FinanceCardEditSheet
        card={null}
        mode="create"
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(id) =>
        {
          setVisibleCardId(id)
          setDetailId(id)
        }}
      />
      <FinanceCardLedgerSheet
        card={primaryCard ?? null}
        visible={ledgerOpen}
        onClose={() => setLedgerOpen(false)}
        onSpend={() => setSheetMode('spend')}
      />
    </>
  )

  // ── Só aparece ao tocar em “Cartões” ─────────────────────
  if (cardsFocus)
  {
    return (
      <View style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <PrimaryButton
            label="Voltar"
            variant="ghost"
            size="sm"
            icon="chevron-back"
            onPress={() => onCardsFocusChange(false)}
          />
          <Text variant="section">Cartões</Text>
          <View style={{ flexDirection: 'row', gap: 4 }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Personalizar cartão"
              onPress={openEditPrimary}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.65 : 1,
              })}
            >
              <Icon name="settings-outline" size={20} weight="regular" color={colors.inkMuted} />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Novo cartão"
              onPress={() => setCreateOpen(true)}
              style={({ pressed }) => ({
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
                opacity: pressed ? 0.65 : 1,
              })}
            >
              <Icon name="add" size={22} weight="regular" color={colors.ink} />
            </Pressable>
          </View>
        </View>

        {cards.length === 0 ? (
          <View style={{ gap: space.md, paddingTop: space.sm }}>
            <EmptyState title="Nenhum cartão" body="Crie um cartão e personalize o visual." />
            <PrimaryButton label="Novo cartão" icon="card-outline" onPress={() => setCreateOpen(true)} />
          </View>
        ) : (
          <>
            <CardCarousel
              cards={cards}
              selectedId={visibleCardId}
              onSelect={(id) =>
              {
                setVisibleCardId(id)
                setDetailId(id)
              }}
              onVisibleChange={setVisibleCardId}
            />
            <Text variant="caption" muted style={{ textAlign: 'center' }}>
              Toque no cartão para ver os detalhes.
            </Text>
            {onGoCartoes ? (
              <PrimaryButton
                label="Gerenciar em Contas"
                variant="link"
                size="sm"
                onPress={() =>
                {
                  onCardsFocusChange(false)
                  onGoCartoes()
                }}
              />
            ) : null}
          </>
        )}
        {sheets}
        <View style={{ marginBottom: fabClearance }} />
      </View>
    )
  }

  // blocos da Carteira: plano sobre o fundo petróleo, separado por divisória 1px
  const blocoSaldo = (
    <View
      style={{
        gap: 16,
        paddingBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: colors.hairline,
        alignSelf: 'stretch',
        width: '100%',
      }}
    >
      <FinanceBalancePanel />

      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 20, flexWrap: 'wrap' }}>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Anotar gasto"
          onPress={() => openCapture('expense', null, { studio: true })}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
        >
          <Icon name="remove" size={16} weight="regular" color={colors.brandInk} />
          <Text variant="label" color={colors.brandInk} style={{ fontFamily: 'Roboto_500Medium' }}>
            Gasto
          </Text>
        </PressableScale>
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Anotar entrada"
          onPress={() => openCapture('expense', null, { studio: true, lancamento: 'receita' })}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
        >
          <Icon name="add" size={16} weight="regular" color={colors.health} />
          <Text variant="label" color={colors.health} style={{ fontFamily: 'Roboto_500Medium' }}>
            Receita
          </Text>
        </PressableScale>
        {onGoPlanejar ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Planejar mês"
            onPress={onGoPlanejar}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
          >
            <Icon name="trending-up" size={16} weight="regular" color={colors.inkMuted} />
            <Text variant="label" color={colors.inkMuted} style={{ fontFamily: 'Roboto_500Medium' }}>
              Planejar
            </Text>
          </PressableScale>
        ) : null}
        {onGoRetrospectiva ? (
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel="Retrospectiva do ano"
            onPress={onGoRetrospectiva}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44 }}
          >
            <Icon name="calendar-outline" size={16} weight="regular" color={colors.inkMuted} />
            <Text variant="label" color={colors.inkMuted} style={{ fontFamily: 'Roboto_500Medium' }}>
              Seu ano
            </Text>
          </PressableScale>
        ) : null}
      </View>
    </View>
  )
  const blocoTransacoes = (
    <View style={{ gap: space.xs }}>
      <SectionHeader
        title="Lançamentos"
        action={
          <PrimaryButton label="Ver tudo" variant="link" size="sm" onPress={onGoMovimentos} />
        }
      />
      <View>
        {recent.length === 0 ? (
          <EmptyState icon="wallet" title="Nada por aqui" body="Seu próximo gasto aparece nesta lista." />
        ) : (
          recent.map((t, i) =>
          {
            const titulo = normalizeFinanceTitle(t.titulo)
            const isIncome = t.tipo === 'receita'
            const valorTexto = t.valor > 0
              ? `${isIncome ? '+' : '-'}${formatBRL(t.valor)}`
              : 'Sem valor'
            return (
              <Pressable
                key={t.id}
                accessibilityRole="button"
                accessibilityLabel={`${titulo}, ${valorTexto}. Editar`}
                onPress={() => setEditingTx(t.id)}
                style={({ pressed }) => ({
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 12,
                  minHeight: 56,
                  paddingVertical: 10,
                  borderTopWidth: i > 0 ? 1 : 0,
                  borderTopColor: colors.hairline,
                  opacity: pressed ? 0.65 : 1,
                })}
              >
                <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                  <Text variant="body" numberOfLines={1} style={{ fontFamily: 'Roboto_500Medium' }}>
                    {titulo}
                  </Text>
                  <Text variant="caption" muted numberOfLines={1} style={{ fontVariant: ['tabular-nums'] }}>
                    {financeTxSubtitle(t)}
                  </Text>
                </View>
                <Text
                  variant="body"
                  color={t.valor <= 0 ? colors.inkMuted : isIncome ? colors.health : colors.ink}
                  style={{ fontFamily: 'Roboto_500Medium', fontVariant: ['tabular-nums'] }}
                >
                  {valorTexto}
                </Text>
              </Pressable>
            )
          })
        )}
      </View>
    </View>
  )

  // computador: saldo plano sobre o fundo petróleo, separado por divisória 1px
  if (desk)
  {
    const recentDesk = [...txs].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 8)
    return (
      <View style={{ gap: 20 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 16, flexWrap: 'wrap' }}>
          <Text variant="caption" muted>
            {currentMonthLabel()}
          </Text>
          <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap', alignItems: 'center' }}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Novo gasto"
              onPress={() => openCapture('expense', null, { studio: true })}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, opacity: pressed ? 0.65 : 1 })}
            >
              <Icon name="remove" size={16} weight="regular" color={colors.brandInk} />
              <Text variant="label" color={colors.brandInk} style={{ fontFamily: 'Roboto_500Medium' }}>Gasto</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Nova receita"
              onPress={() => openCapture('expense', null, { studio: true, lancamento: 'receita' })}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, opacity: pressed ? 0.65 : 1 })}
            >
              <Icon name="add" size={16} weight="regular" color={colors.health} />
              <Text variant="label" color={colors.health} style={{ fontFamily: 'Roboto_500Medium' }}>Receita</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Cartões"
              onPress={() => (onGoCartoes ? onGoCartoes() : onCardsFocusChange(true))}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, opacity: pressed ? 0.65 : 1 })}
            >
              <Icon name="card-outline" size={16} weight="regular" color={colors.inkMuted} />
              <Text variant="label" color={colors.inkMuted}>Cartões</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Análise"
              onPress={() => (onGoAnalise ? onGoAnalise() : onGoMovimentos())}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, opacity: pressed ? 0.65 : 1 })}
            >
              <Icon name="analytics" size={16} weight="regular" color={colors.inkMuted} />
              <Text variant="label" color={colors.inkMuted}>Análise</Text>
            </Pressable>
            {onGoPlanejar ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Planejar mês"
                onPress={onGoPlanejar}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, opacity: pressed ? 0.65 : 1 })}
              >
                <Icon name="trending-up" size={16} weight="regular" color={colors.inkMuted} />
                <Text variant="label" color={colors.inkMuted}>Planejar</Text>
              </Pressable>
            ) : null}
            {onGoRetrospectiva ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Seu ano"
                onPress={onGoRetrospectiva}
                style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, opacity: pressed ? 0.65 : 1 })}
              >
                <Icon name="calendar-outline" size={16} weight="regular" color={colors.inkMuted} />
                <Text variant="label" color={colors.inkMuted}>Seu ano</Text>
              </Pressable>
            ) : null}
          </View>
        </View>

        {/* aviso que só aparece no dia do salário: largura toda, acima da grade */}
        <SalaryConfirmCard />

        <View style={{ paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
          <FinanceBalancePanel />
        </View>

        <View style={deskGrid.grid}>
          <View style={[deskGrid.span2, { paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.hairline }]}>
            <MonthProjectionCard />
          </View>
          <View style={[deskGrid.span2, { paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.hairline }]}>
            <FinanceMes />
          </View>
          <View style={deskGrid.span2}>
            <DeskPanelHeader title="Últimos lançamentos" actionLabel="Ver extrato" onAction={onGoMovimentos} />
            {recentDesk.length === 0 ? (
              <EmptyState icon="wallet" title="Nada por aqui" body="Seu próximo gasto aparece nesta lista." />
            ) : (
              <FinanceTxTable rows={recentDesk} onPress={setEditingTx} />
            )}
          </View>
        </View>
        {sheets}
        <FinanceTxEditSheet txId={editingTx} onClose={() => setEditingTx(null)} />
      </View>
    )
  }

  if (duas)
  {
    return (
      <View style={{ flexDirection: 'row', gap: space.xl, alignItems: 'stretch', width: '100%' }}>
        {/* metades iguais: a divisória fica no meio e a lista de lançamentos não espreme o título */}
        <View style={{ flex: 1, minWidth: 0, gap: space.md }}>
          {blocoSaldo}
          <SalaryConfirmCard />
          <FinanceMes />
        </View>
        <View style={{ flex: 1, minWidth: 0, borderLeftWidth: 1, borderLeftColor: colors.hairline, paddingLeft: space.xl }}>
          {blocoTransacoes}
        </View>
        {sheets}
        <FinanceTxEditSheet txId={editingTx} onClose={() => setEditingTx(null)} />
      </View>
    )
  }

  return (
    <View style={{ gap: space.md, width: '100%', alignSelf: 'stretch' }}>
      <View style={{ gap: space.md, width: '100%' }}>
        {blocoSaldo}
        <SalaryConfirmCard />
        <FinanceMes />
        {blocoTransacoes}
      </View>
      {sheets}
      <FinanceTxEditSheet txId={editingTx} onClose={() => setEditingTx(null)} />
      {isDesktop ? null : <View style={{ marginBottom: fabClearance }} />}
    </View>
  )
}
