import { type ReactNode, useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import {
  computeSaldoDisponivel,
  formatBRL,
  todayIso,
  formatSaldo,
} from '@simply-life/shared'
import { Text, SectionHeader, EmptyState, SubNavTabs, PrimaryButton, Icon } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useFixaMetaStore } from '../../store/fixaMetaStore'
import { FIXA_URGENCIA_LABELS } from '../../lib/fixaMeta'
import { FinanceIcon } from '../../lib/financeIcons'
import { visibleContasTabs, type ContasSubTab } from './financeNav'
import { useModules } from '../../hooks/useModules'
import { FinanceCardsHub } from './FinanceCardsHub'
import { InvitePartnerCard } from './InvitePartnerCard'
import { FinanceCategoriesSheet } from './FinanceCategoriesSheet'
import { FinanceFixasSheet } from './FinanceFixasSheet'
import { FinanceSalaryPane } from './FinanceSalaryPane'
import { useWebDesk } from '../dashboard/web/webBox'
import { WebHoverable } from '../dashboard/web/WebHoverable'
import { webStyle } from '../dashboard/web/webStyle'
import { WEB_DISPLAY_FONT } from '../dashboard/web/webTypography'
import { useFinanceDeskGrid } from './desk/deskLayout'
import { DeskPanelHeader } from './desk/DeskPanelHeader'
import { useCategoryMetaStore } from '../../store/categoryMetaStore'
import { resolveCategoryMeta, visibleCategoryIds } from '../../lib/categoryMeta'

type Props = {
  subTab: ContasSubTab
  onSubTabChange: (tab: ContasSubTab) => void
  onGoMovimentos?: () => void
  /** tela propria de um item (celular): sem as abas */
  hideTabs?: boolean
  /** celular: abre a tela do item tocado na lista */
  onOpenSub?: (tab: ContasSubTab) => void
}

/** Vencimento em texto: paga, venceu (em aberto e atrasada) ou vence. */
function billSubtitle(status: 'aberta' | 'paga', iso: string): string
{
  const day = new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })
  if (status === 'paga') return `Paga · ${day}`
  return iso < todayIso() ? `Venceu ${day}` : `Vence ${day}`
}

export function FinanceContasTab({ subTab, onSubTabChange, onGoMovimentos, hideTabs, onOpenSub }: Props)
{
  const { colors, space } = useTheme()
  const txs = useDataStore((s) => s.finance)
  const cash = useDataStore((s) => s.cashAccount)
  const cards = useDataStore((s) => s.financeCards)
  const fixas = useDataStore((s) => s.contasFixas)
  const bills = useDataStore((s) => s.contasAPagar)
  const pos = computeSaldoDisponivel(cash, txs, fixas)
  const [catsOpen, setCatsOpen] = useState(false)
  const [fixasOpen, setFixasOpen] = useState(false)
  const [fixasCreate, setFixasCreate] = useState(false)
  const openFixas = (create = false) =>
  {
    setFixasCreate(create)
    setFixasOpen(true)
  }
  const closeFixas = () =>
  {
    setFixasOpen(false)
    setFixasCreate(false)
  }
  const hydrateFixas = useFixaMetaStore((s) => s.hydrate)
  const resolveFixa = useFixaMetaStore((s) => s.resolve)
  const fixaMap = useFixaMetaStore((s) => s.map)
  const subTabs = visibleContasTabs(useModules().on)
  const desk = useWebDesk()
  const deskGrid = useFinanceDeskGrid()
  const catMap = useCategoryMetaStore((s) => s.map)
  const shown = subTabs.some((t) => t.id === subTab) ? subTab : (subTabs[0]?.id ?? subTab)
  useEffect(() =>
  {
    if (shown !== subTab) onSubTabChange(shown)
  }, [shown, subTab, onSubTabChange])

  useEffect(() =>
  {
    void hydrateFixas()
  }, [hydrateFixas])

  const subIcon = (id: ContasSubTab) =>
    id === 'conta' ? 'wallet' as const
      : id === 'salario' ? 'cash' as const
        : id === 'cartoes' ? 'card' as const
          : id === 'faturas' ? 'receipt' as const
            : 'repeat' as const
  const subCount = (id: ContasSubTab) =>
    id === 'cartoes' && cards.length
      ? cards.length
      : id === 'faturas' && bills.some((b) => b.status === 'aberta')
        ? bills.filter((b) => b.status === 'aberta').length
        : id === 'contas-fixas' && fixas.some((c) => c.ativa)
          ? fixas.filter((c) => c.ativa).length
          : undefined

  // celular: linhas planas nativas separadas por 1px, ícone monocromático sem caixa colorida
  if (!desk && !hideTabs)
  {
    return (
      <View>
        {subTabs.map((t, idx) =>
        {
          const count = subCount(t.id)
          return (
            <Pressable
              key={t.id}
              accessibilityRole="button"
              accessibilityLabel={count != null ? `${t.label}, ${count}` : t.label}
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
              <Icon name={subIcon(t.id)} size={20} weight="regular" color={colors.inkMuted} />
              <Text variant="body" style={{ flex: 1 }}>
                {t.label}
              </Text>
              {count != null ? (
                <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                  {count}
                </Text>
              ) : null}
              <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
            </Pressable>
          )
        })}
      </View>
    )
  }

  return (
    <View style={{ gap: space.md }}>
      {hideTabs ? null : (
        <SubNavTabs
          variant="line"
          tabs={subTabs.map((t) => ({
            ...t,
            count: subCount(t.id),
          }))}
          value={subTab}
          onChange={onSubTabChange}
          accent="finance"
        />
      )}

      {subTab === 'conta' && desk && (
        // computador: saldo, categorias e convite planos separados por divisória 1px
        <View style={deskGrid.grid}>
          <View style={[deskGrid.span2, { gap: 16, paddingBottom: 16, borderBottomWidth: 1, borderBottomColor: colors.hairline }]}>
            <DeskPanelHeader title="Conta corrente" />
            <Text style={{ fontFamily: WEB_DISPLAY_FONT, fontSize: 36, lineHeight: 44, color: colors.ink, fontVariant: ['tabular-nums'] }}>
              {formatSaldo(pos.disponivel)}
            </Text>
            <View style={{ flexDirection: 'row', gap: 48, flexWrap: 'wrap' }}>
              <View style={{ gap: 2 }}>
                <Text variant="caption" muted>Receitas</Text>
                <Text variant="body" color={colors.health} style={{ fontFamily: 'Lexend_500Medium', fontVariant: ['tabular-nums'] }}>
                  {formatBRL(pos.receitas)}
                </Text>
              </View>
              <View style={{ gap: 2 }}>
                <Text variant="caption" muted>Despesas</Text>
                <Text variant="body" style={{ fontFamily: 'Lexend_500Medium', fontVariant: ['tabular-nums'] }}>
                  {formatBRL(pos.despesas)}
                </Text>
              </View>
              <View style={{ gap: 2 }}>
                <Text variant="caption" muted>Fixas do mês</Text>
                <Text variant="body" style={{ fontFamily: 'Lexend_500Medium', fontVariant: ['tabular-nums'] }}>
                  {formatBRL(pos.fixasMes)}
                </Text>
              </View>
            </View>
          </View>
          <View style={{ gap: 16 }}>
            <View style={{ gap: 8 }}>
              <DeskPanelHeader
                title="Categorias"
                actionLabel="Editar"
                onAction={() => setCatsOpen(true)}
              />
              <View>
                {visibleCategoryIds(catMap).map((id, idx) =>
                {
                  const meta = resolveCategoryMeta(id, catMap)
                  return (
                    <View
                      key={id}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 10,
                        paddingVertical: 8,
                        borderTopWidth: idx > 0 ? 1 : 0,
                        borderTopColor: colors.hairline,
                      }}
                    >
                      <FinanceIcon name={String(meta.icon)} size={18} color={colors.inkMuted} />
                      <Text variant="body">{meta.label}</Text>
                    </View>
                  )
                })}
              </View>
            </View>
            <InvitePartnerCard />
          </View>
          <FinanceCategoriesSheet visible={catsOpen} onClose={() => setCatsOpen(false)} />
        </View>
      )}

      {subTab === 'conta' && !desk && (
        <View style={{ gap: space.md }}>
          <View style={{ gap: space.md, paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
            <SectionHeader title="Conta corrente" />
            <Text variant="hero" color={colors.ink} style={{ fontVariant: ['tabular-nums'] }}>
              {formatSaldo(pos.disponivel)}
            </Text>
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="caption" muted>Receitas</Text>
                <Text variant="bodyStrong" color={colors.health} style={{ fontVariant: ['tabular-nums'] }}>
                  {formatBRL(pos.receitas)}
                </Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="caption" muted>Despesas</Text>
                <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                  {formatBRL(pos.despesas)}
                </Text>
              </View>
              <View style={{ flex: 1, gap: 2 }}>
                <Text variant="caption" muted>Fixas</Text>
                <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
                  {formatBRL(pos.fixasMes)}
                </Text>
              </View>
            </View>
          </View>
          <InvitePartnerCard />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Editar categorias"
            onPress={() => setCatsOpen(true)}
            style={({ pressed }) => ({
              flexDirection: 'row',
              alignItems: 'center',
              gap: 12,
              minHeight: 52,
              paddingVertical: 10,
              borderTopWidth: 1,
              borderTopColor: colors.hairline,
              opacity: pressed ? 0.65 : 1,
            })}
          >
            <Icon name="pricetag" size={20} weight="regular" color={colors.inkMuted} />
            <Text variant="body" style={{ flex: 1 }}>Categorias</Text>
            <Text variant="caption" color={colors.axel}>Editar</Text>
            <Icon name="chevron-forward" size={16} color={colors.inkFaint} />
          </Pressable>
          <FinanceCategoriesSheet visible={catsOpen} onClose={() => setCatsOpen(false)} />
        </View>
      )}

      {subTab === 'salario' && (
        // computador: formulário com largura de leitura, não esticado na tela toda
        <View style={desk ? { maxWidth: 760 } : undefined}>
          <FinanceSalaryPane />
        </View>
      )}

      {subTab === 'cartoes' && (
        <FinanceCardsHub
          cards={cards}
          onExtrato={() => onGoMovimentos?.()}
          onFaturas={() => onSubTabChange('faturas')}
        />
      )}

      {subTab === 'faturas' && desk && (
        <View style={{ gap: 12 }}>
          <DeskPanelHeader
            title="A pagar"
            actionLabel="Nova conta fixa"
            onAction={() => openFixas(true)}
          />
          {bills.length === 0 ? (
            <EmptyState title="Nada a pagar neste mês" body="Cadastre uma conta fixa para acompanhar aqui." />
          ) : (
            <DeskTable
              cols="minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) 140px"
              head={['Conta', 'Vencimento', 'Situação', 'Valor']}
              rows={[...bills]
                .sort((a, b) =>
                  (a.status === b.status ? 0 : a.status === 'aberta' ? -1 : 1)
                  || a.vencimento.localeCompare(b.vencimento))
                .map((bill) =>
                {
                  const iso = bill.vencimento.slice(0, 10)
                  const late = bill.status === 'aberta' && iso < todayIso()
                  return {
                    key: String(bill.id),
                    cells: [
                      <Text key="t" variant="body" numberOfLines={1} style={{ fontSize: 16, lineHeight: 22 }}>{bill.titulo}</Text>,
                      <Text key="v" variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                        {new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' })}
                      </Text>,
                      <Text key="s" variant="caption" color={late ? colors.danger : bill.status === 'paga' ? colors.health : colors.inkMuted}>
                        {bill.status === 'paga' ? 'Paga' : late ? 'Venceu' : 'Em aberto'}
                      </Text>,
                      <Text key="r" variant="body" style={{ fontSize: 16, lineHeight: 22, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                        {formatBRL(bill.valor)}
                      </Text>,
                    ],
                  }
                })}
            />
          )}
        </View>
      )}

      {subTab === 'faturas' && !desk && (
        <View style={{ gap: space.sm }}>
          <SectionHeader
            title="A pagar"
            action={
              <PrimaryButton
                label="Conta fixa"
                variant="link"
                size="sm"
                onPress={() => openFixas(true)}
              />
            }
          />
          {bills.length === 0 ? (
            <EmptyState title="Nada a pagar neste mês" body="Cadastre uma conta fixa para ela voltar todo mês." />
          ) : (
            [...bills]
              .sort((a, b) =>
                (a.status === b.status ? 0 : a.status === 'aberta' ? -1 : 1)
                || a.vencimento.localeCompare(b.vencimento))
              .map((bill, i) =>
              {
                const iso = bill.vencimento.slice(0, 10)
                const late = bill.status === 'aberta' && iso < todayIso()
                return (
                  <View
                    key={bill.id}
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 12,
                      minHeight: 56,
                      paddingVertical: 10,
                      borderTopWidth: i > 0 ? 1 : 0,
                      borderTopColor: colors.hairline,
                    }}
                  >
                    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                      <Text variant="body" numberOfLines={1} style={{ fontFamily: 'Lexend_500Medium' }}>
                        {bill.titulo}
                      </Text>
                      <Text
                        variant="caption"
                        color={late ? colors.danger : bill.status === 'paga' ? colors.health : colors.inkMuted}
                        style={{ fontVariant: ['tabular-nums'] }}
                      >
                        {billSubtitle(bill.status, iso)}
                      </Text>
                    </View>
                    <Text variant="body" style={{ fontFamily: 'Lexend_500Medium', fontVariant: ['tabular-nums'] }}>
                      {formatBRL(bill.valor)}
                    </Text>
                  </View>
                )
              })
          )}
        </View>
      )}

      {subTab === 'contas-fixas' && desk && (
        <View style={{ gap: 12 }}>
          <DeskPanelHeader
            title="Contas fixas"
            subtitle={`${formatBRL(fixas.filter((c) => c.ativa).reduce((a, c) => a + c.valor, 0))} por mês`}
            actionLabel="Editar"
            onAction={() => openFixas(false)}
          />
          {fixas.length === 0 ? (
            <EmptyState title="Sem contas fixas" body="Aluguel, internet e assinaturas ficam aqui." />
          ) : (
            <DeskTable
              cols="minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) 140px"
              head={['Conta', 'Vencimento', 'Urgência', 'Valor']}
              onRowPress={() => openFixas(false)}
              rows={fixas.map((conta) =>
              {
                const meta = resolveFixa(conta.id, conta.categoria)
                return {
                  key: String(conta.id),
                  cells: [
                    <View key="n" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <FinanceIcon name={meta.icon} size={18} color={colors.inkMuted} />
                      <Text variant="body" numberOfLines={1} style={{ fontSize: 16, lineHeight: 22, flexShrink: 1 }}>{conta.nome}</Text>
                    </View>,
                    <Text key="d" variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>Dia {conta.diaVencimento}</Text>,
                    <Text key="u" variant="caption" muted>{FIXA_URGENCIA_LABELS[meta.urgencia]}</Text>,
                    <Text key="v" variant="body" style={{ fontSize: 16, lineHeight: 22, textAlign: 'right', fontVariant: ['tabular-nums'] }}>
                      {formatBRL(conta.valor)}
                    </Text>,
                  ],
                }
              })}
            />
          )}
        </View>
      )}

      {subTab === 'contas-fixas' && !desk && (
        <View style={{ gap: space.sm }}>
          <SectionHeader
            title="Contas fixas"
            action={
              <PrimaryButton
                label="Editar"
                variant="link"
                size="sm"
                onPress={() => openFixas(false)}
              />
            }
          />
          {fixas.length === 0 ? (
            <EmptyState title="Sem contas fixas" body="Aluguel, internet e assinaturas ficam aqui." />
          ) : (
            fixas.map((conta, i) =>
            {
              const meta = resolveFixa(conta.id, conta.categoria)
              void fixaMap
              return (
                <Pressable
                  key={conta.id}
                  accessibilityRole="button"
                  accessibilityLabel={`${conta.nome}, ${formatBRL(conta.valor)}`}
                  onPress={() => openFixas(false)}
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
                  <FinanceIcon name={meta.icon} size={20} color={colors.inkMuted} />
                  <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
                    <Text variant="body" numberOfLines={1} style={{ fontFamily: 'Lexend_500Medium' }}>
                      {conta.nome}
                    </Text>
                    <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                      Dia {conta.diaVencimento} · {FIXA_URGENCIA_LABELS[meta.urgencia]}
                    </Text>
                  </View>
                  <Text variant="body" style={{ fontFamily: 'Lexend_500Medium', fontVariant: ['tabular-nums'] }}>
                    {formatBRL(conta.valor)}
                  </Text>
                </Pressable>
              )
            })
          )}
        </View>
      )}
      <FinanceFixasSheet visible={fixasOpen} create={fixasCreate} onClose={closeFixas} />
    </View>
  )
}

/** Tabela simples do computador: cabeçalho fino e linhas alinhadas na mesma grade. */
function DeskTable({
  cols,
  head,
  rows,
  onRowPress,
}: {
  cols: string
  head: string[]
  rows: { key: string; cells: ReactNode[] }[]
  onRowPress?: (key: string) => void
})
{
  const { colors } = useTheme()
  const grid = { display: 'grid', gridTemplateColumns: cols, columnGap: 16, alignItems: 'center' }
  return (
    <View>
      <View style={webStyle({ ...grid, paddingBottom: 10, borderBottomWidth: 1, borderBottomColor: colors.hairline })}>
        {head.map((h, i) => (
          <Text key={h} variant="label" muted style={i === head.length - 1 ? { textAlign: 'right' } : undefined}>{h}</Text>
        ))}
      </View>
      {rows.map((r, i) => (
        <WebHoverable
          key={r.key}
          onPress={onRowPress ? () => onRowPress(r.key) : undefined}
          style={(hovered) => webStyle({
            ...grid,
            minHeight: 52,
            paddingVertical: 10,
            borderBottomWidth: i < rows.length - 1 ? 1 : 0,
            borderBottomColor: colors.hairline,
            backgroundColor: hovered && onRowPress ? colors.surface : 'transparent',
            cursor: onRowPress ? 'pointer' : 'default',
          })}
        >
          {r.cells}
        </WebHoverable>
      ))}
    </View>
  )
}
