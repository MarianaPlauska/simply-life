import { useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import { Icon } from '../../ui/Icon'
import { formatBRL, cardFaturaAbertaDisplay, cardUso, type FinanceCard } from '@simply-life/shared'
import {
  Text,
  EmptyState,
  SectionHeader,
  PrimaryButton,
} from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useAuthStore } from '../../store/authStore'
import { CardCarousel } from './CardCarousel'
import { FinanceCardDetailSheet } from './FinanceCardDetailSheet'
import { CardInvoiceSpendSheet } from './CardInvoiceSpendSheet'
import { FinanceCardEditSheet } from './FinanceCardEditSheet'
import { FinanceCardLedgerSheet } from './FinanceCardLedgerSheet'
import { CardExtraSheet } from './CardExtraSheet'
import { useWebDesk } from '../dashboard/web/webBox'
import { WebHoverable } from '../dashboard/web/WebHoverable'
import { webStyle } from '../dashboard/web/webStyle'
import { WEB_DISPLAY_FONT } from '../dashboard/web/webTypography'
import { useFinanceDeskGrid } from './desk/deskLayout'
import { DeskPanelHeader } from './desk/DeskPanelHeader'

type Props = {
  cards: FinanceCard[]
  onExtrato: () => void
  onFaturas: () => void
  onMais?: () => void
}

const ACTIONS = [
  { id: 'gasto', label: 'Gasto', icon: 'arrow-up-outline' as const },
  { id: 'lancamentos', label: 'Lançam.', icon: 'list-outline' as const },
  { id: 'editar', label: 'Editar', icon: 'create-outline' as const },
  { id: 'adicional', label: 'Adicional', icon: 'add-outline' as const },
  { id: 'fatura', label: 'Fatura', icon: 'receipt-outline' as const },
]

/**
 * Aba Cartões - carousel, CRUD local, lançamentos e gasto em layout plano.
 */
export function FinanceCardsHub({
  cards,
}: Props)
{
  const { colors, space } = useTheme()
  const txs = useDataStore((s) => s.finance)
  const payCardInvoice = useDataStore((s) => s.payCardInvoice)
  const isGuest = useAuthStore((s) => s.isGuest)
  const [detailId, setDetailId] = useState<string | null>(null)
  const [visibleId, setVisibleId] = useState<string | null>(cards[0]?.id ?? null)
  const [sheetMode, setSheetMode] = useState<'invoice' | 'spend' | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [createOpen, setCreateOpen] = useState(false)
  const [ledgerOpen, setLedgerOpen] = useState(false)
  const primary = cards.find((c) => c.id === visibleId) ?? cards[0]
  const desk = useWebDesk()
  const deskGrid = useFinanceDeskGrid()
  const detailCard = cards.find((c) => c.id === detailId) ?? null
  const sheetCard = primary
  const [extraOpen, setExtraOpen] = useState(false)
  const uso = primary ? cardUso(primary, txs) : null
  const faturaPrimary = uso?.fatura ?? 0
  const usadoPct = uso?.usadoPct ?? 0
  const limiteTexto = uso
    ? `${formatBRL(primary!.limite)}${uso.adicional > 0 ? ` + ${formatBRL(uso.adicional)} adicional` : ''}`
    : ''

  useEffect(() =>
  {
    if (visibleId && cards.some((c) => c.id === visibleId)) return
    setVisibleId(cards[0]?.id ?? null)
  }, [cards, visibleId])

  const onAction = (id: string) =>
  {
    if (id === 'gasto') setSheetMode('spend')
    else if (id === 'lancamentos') setLedgerOpen(true)
    else if (id === 'editar') setEditOpen(true)
    else if (id === 'adicional') setExtraOpen(true)
    else if (id === 'fatura') setSheetMode('invoice')
  }

  if (cards.length === 0)
  {
    return (
      <View style={{ gap: space.md }}>
        <EmptyState
          title="Nenhum cartão"
          body="Crie o primeiro cartão para acompanhar limite e fatura."
        />
        <PrimaryButton label="Novo cartão" onPress={() => setCreateOpen(true)} />
        <FinanceCardEditSheet
          card={null}
          mode="create"
          visible={createOpen}
          onClose={() => setCreateOpen(false)}
          onCreated={(id) => setVisibleId(id)}
        />
      </View>
    )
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
        card={sheetCard ?? null}
        mode={sheetMode}
        onClose={() => setSheetMode(null)}
      />
      <FinanceCardEditSheet
        card={primary ?? null}
        mode="edit"
        visible={editOpen}
        onClose={() => setEditOpen(false)}
      />
      <FinanceCardEditSheet
        card={null}
        mode="create"
        visible={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreated={(id) => setVisibleId(id)}
      />
      <CardExtraSheet card={primary ?? null} visible={extraOpen} onClose={() => setExtraOpen(false)} />
      <FinanceCardLedgerSheet
        card={primary ?? null}
        visible={ledgerOpen}
        onClose={() => setLedgerOpen(false)}
        onSpend={() => setSheetMode('spend')}
      />
    </>
  )

  if (desk)
  {
    const cols = 'minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1fr)'
    const deskLabel: Record<string, string> = {
      gasto: 'Gasto no cartão',
      lancamentos: 'Lançamentos',
      editar: 'Editar',
      adicional: 'Adicional',
      fatura: 'Fatura',
    }
    return (
      <View style={{ gap: 20 }}>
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
          <Text variant="caption" muted style={{ marginRight: 'auto' }}>
            {primary ? primary.nome : 'Cartões'}
          </Text>
          {ACTIONS.map((a) => (
            <Pressable
              key={a.id}
              accessibilityRole="button"
              onPress={() => onAction(a.id)}
              style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, opacity: pressed ? 0.65 : 1 })}
            >
              <Icon name={a.icon} size={16} weight="regular" color={colors.inkMuted} />
              <Text variant="label" color={colors.inkMuted}>{deskLabel[a.id] ?? a.label}</Text>
            </Pressable>
          ))}
          <Pressable
            accessibilityRole="button"
            onPress={() => setCreateOpen(true)}
            style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 40, opacity: pressed ? 0.65 : 1 })}
          >
            <Icon name="add" size={16} weight="regular" color={colors.brandInk} />
            <Text variant="label" color={colors.brandInk} style={{ fontFamily: 'Lexend_500Medium' }}>Novo cartão</Text>
          </Pressable>
        </View>

        <View style={deskGrid.grid}>
          <View>
            <CardCarousel
              cards={cards}
              selectedId={visibleId}
              onSelect={(id) =>
              {
                setVisibleId(id)
                setDetailId(id)
              }}
              onVisibleChange={setVisibleId}
              maxCardWidth={320}
            />
          </View>
          {primary ? (
            <View style={[deskGrid.span2, { gap: 16, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.hairline }]}>
              <DeskPanelHeader title="Limite e fatura" subtitle={primary.nome} />
              <View style={{ flexDirection: 'row', columnGap: 48, rowGap: 12, flexWrap: 'wrap' }}>
                <View style={{ gap: 2 }}>
                  <Text variant="caption" muted>Disponível</Text>
                  <Text style={{ fontFamily: WEB_DISPLAY_FONT, fontSize: 32, lineHeight: 40, color: colors.health, fontVariant: ['tabular-nums'] }}>
                    {formatBRL(uso?.disponivel ?? 0)}
                  </Text>
                </View>
                <View style={{ gap: 2 }}>
                  <Text variant="caption" muted>Fatura aberta</Text>
                  <Text style={{ fontFamily: WEB_DISPLAY_FONT, fontSize: 32, lineHeight: 40, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                    {formatBRL(faturaPrimary)}
                  </Text>
                </View>
                <View style={{ gap: 2 }}>
                  <Text variant="caption" muted>Vencimento</Text>
                  <Text style={{ fontFamily: WEB_DISPLAY_FONT, fontSize: 32, lineHeight: 40, color: colors.ink, fontVariant: ['tabular-nums'] }}>
                    Dia {String(primary.diaVencimento).padStart(2, '0')}
                  </Text>
                </View>
              </View>
              <View style={{ gap: 6 }}>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.hairline, overflow: 'hidden' }}>
                  <View style={{ width: `${usadoPct}%`, height: '100%', backgroundColor: colors.axelFill }} />
                </View>
                <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                  {usadoPct}% de {limiteTexto}
                </Text>
              </View>
              {faturaPrimary > 0 ? (
                <PrimaryButton
                  label="Pagar fatura"
                  size="sm"
                  onPress={() => void payCardInvoice(primary.id, isGuest)}
                />
              ) : null}
            </View>
          ) : null}

          <View style={deskGrid.spanAll}>
            <DeskPanelHeader title="Seus cartões" />
            <View
              style={webStyle({
                display: 'grid',
                gridTemplateColumns: cols,
                columnGap: 16,
                paddingBottom: 10,
                borderBottomWidth: 1,
                borderBottomColor: colors.hairline,
              })}
            >
              {['Cartão', 'Bandeira', 'Vencimento', 'Fatura aberta', 'Limite'].map((h, i) => (
                <Text key={h} variant="label" muted style={i >= 3 ? { textAlign: 'right' } : undefined}>{h}</Text>
              ))}
            </View>
            {cards.map((card, i) => (
              <WebHoverable
                key={`row-${card.id}`}
                onPress={() =>
                {
                  setVisibleId(card.id)
                  setDetailId(card.id)
                }}
                accessibilityLabel={`Abrir ${card.nome}`}
                style={(hovered) => webStyle({
                  display: 'grid',
                  gridTemplateColumns: cols,
                  columnGap: 16,
                  alignItems: 'center',
                  minHeight: 52,
                  paddingVertical: 10,
                  borderBottomWidth: i < cards.length - 1 ? 1 : 0,
                  borderBottomColor: colors.hairline,
                  backgroundColor: hovered ? colors.surface : 'transparent',
                  cursor: 'pointer',
                })}
              >
                <Text variant="body" style={{ fontSize: 16, lineHeight: 22 }} numberOfLines={1}>
                  {card.nome}{card.status === 'ativo' ? '' : ' (bloqueado)'}
                </Text>
                <Text variant="caption" muted>{card.bandeira === 'visa' ? 'Visa' : 'Mastercard'}</Text>
                <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>Dia {String(card.diaVencimento).padStart(2, '0')}</Text>
                <Text variant="body" style={{ fontSize: 16, lineHeight: 22, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                  {formatBRL(cardFaturaAbertaDisplay(card, txs))}
                </Text>
                <Text variant="body" style={{ fontSize: 16, lineHeight: 22, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                  {formatBRL(card.limite)}
                </Text>
              </WebHoverable>
            ))}
          </View>
        </View>
        {sheets}
      </View>
    )
  }

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', justifyContent: 'flex-end' }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Novo cartão"
          onPress={() => setCreateOpen(true)}
          style={({ pressed }) => ({
            flexDirection: 'row',
            alignItems: 'center',
            gap: 4,
            minHeight: 44,
            opacity: pressed ? 0.65 : 1,
          })}
        >
          <Icon name="add" size={16} weight="regular" color={colors.brandInk} />
          <Text variant="label" color={colors.brandInk} style={{ fontFamily: 'Lexend_500Medium' }}>
            Novo cartão
          </Text>
        </Pressable>
      </View>

      <CardCarousel
        cards={cards}
        selectedId={visibleId}
        onSelect={(id) =>
        {
          setVisibleId(id)
          setDetailId(id)
        }}
        onVisibleChange={setVisibleId}
      />

      <View
        style={{
          flexDirection: 'row',
          justifyContent: 'space-between',
          gap: 4,
          paddingVertical: 8,
          borderTopWidth: 1,
          borderBottomWidth: 1,
          borderColor: colors.hairline,
        }}
      >
        {ACTIONS.map((a) => (
          <Pressable
            key={a.id}
            onPress={() => onAction(a.id)}
            accessibilityRole="button"
            accessibilityLabel={a.label}
            style={({ pressed }) => ({
              flex: 1,
              alignItems: 'center',
              gap: 6,
              minHeight: 56,
              justifyContent: 'center',
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Icon name={a.icon} size={20} weight="regular" color={colors.inkMuted} />
            <Text variant="micro" muted style={{ fontSize: 12 }}>
              {a.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {primary ? (
        <View style={{ gap: space.sm, paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
          <SectionHeader title="Limite e fatura" subtitle={primary.nome} />
          <View style={{ flexDirection: 'row', gap: space.md }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text variant="caption" muted>Disponível</Text>
              <Text variant="title" color={colors.health} style={{ fontSize: 20, fontVariant: ['tabular-nums'] }}>
                {formatBRL(uso?.disponivel ?? 0)}
              </Text>
            </View>
            <View style={{ flex: 1, gap: 4 }}>
              <Text variant="caption" muted>Fatura aberta</Text>
              <Text variant="title" color={colors.ink} style={{ fontSize: 20, fontVariant: ['tabular-nums'] }}>
                {formatBRL(faturaPrimary)}
              </Text>
            </View>
          </View>
          <View
            style={{
              height: 6,
              borderRadius: 3,
              backgroundColor: colors.hairline,
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                width: `${usadoPct}%`,
                height: '100%',
                backgroundColor: colors.axelFill,
              }}
            />
          </View>
          <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
            {formatBRL(faturaPrimary)} / {limiteTexto}
          </Text>
          {faturaPrimary > 0 ? (
            <PrimaryButton
              label="Pagar fatura"
              size="sm"
              onPress={() => void payCardInvoice(primary.id, isGuest)}
            />
          ) : null}
        </View>
      ) : null}

      <View style={{ gap: space.xs }}>
        <SectionHeader title="Seus cartões" />
        <View>
          {cards.map((card, i) => (
            <Pressable
              key={`row-${card.id}`}
              accessibilityRole="button"
              accessibilityLabel={`Abrir ${card.nome}`}
              onPress={() =>
              {
                setVisibleId(card.id)
                setDetailId(card.id)
              }}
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
                <Text variant="body" numberOfLines={1} style={{ fontFamily: 'Lexend_500Medium' }}>
                  {card.nome}
                </Text>
                <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                  {card.bandeira === 'visa' ? 'Visa' : 'Mastercard'} · vence dia {String(card.diaVencimento).padStart(2, '0')}
                </Text>
              </View>
              <Text variant="body" style={{ fontFamily: 'Lexend_500Medium', fontVariant: ['tabular-nums'] }}>
                {card.status === 'ativo' ? formatBRL(card.limite) : 'Bloq.'}
              </Text>
              <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
            </Pressable>
          ))}
        </View>
      </View>

      {sheets}
    </View>
  )
}
