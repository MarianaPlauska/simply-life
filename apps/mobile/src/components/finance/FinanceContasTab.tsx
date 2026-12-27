import { type ReactNode, useEffect, useState } from 'react'
import { Pressable, View } from 'react-native'
import {
  BANK_ACCOUNT_TYPE_LABELS,
  computeMultiAccountBalances,
  computeSaldoDisponivel,
  formatBRL,
  parseBrlNumber,
  summarizePendingSplits,
  todayIso,
  formatSaldo,
  type BankAccountType,
} from '@simply-life/shared'
import { Text, SectionHeader, EmptyState, SubNavTabs, PrimaryButton, Icon, Field } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuthStore } from '../../store/authStore'
import { useDataStore } from '../../store/dataStore'
import { applyFinanceExtras, useFinanceExtrasStore } from '../../store/financeExtrasStore'
import { useFixaMetaStore } from '../../store/fixaMetaStore'
import { FIXA_URGENCIA_LABELS } from '../../lib/fixaMeta'
import { FinanceIcon } from '../../lib/financeIcons'
import { confirmDestructive } from '../../lib/confirmDestructive'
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

const ACCOUNT_TYPES: BankAccountType[] = ['corrente', 'beneficio_vr_va', 'reserva', 'dinheiro']

function MultiAccountsAndSplits()
{
  const { colors, space } = useTheme()
  const txs = useDataStore((s) => s.finance)
  const cash = useDataStore((s) => s.cashAccount)
  const addExpenseFromText = useDataStore((s) => s.addExpenseFromText)
  const isGuest = useAuthStore((s) => s.isGuest)
  const finExtras = useFinanceExtrasStore()
  const [newOpen, setNewOpen] = useState(false)
  const [nome, setNome] = useState('')
  const [tipo, setTipo] = useState<BankAccountType>('beneficio_vr_va')
  const [saldoStr, setSaldoStr] = useState('')
  const [trOpen, setTrOpen] = useState(false)
  const [origId, setOrigId] = useState<string>('')
  const [destId, setDestId] = useState<string>('')
  const [trVal, setTrVal] = useState('')
  const [trBusy, setTrBusy] = useState(false)

  useEffect(() =>
  {
    void finExtras.hydrate()
  }, [finExtras])

  const enrichedTxs = applyFinanceExtras(txs, finExtras)
  const balances = computeMultiAccountBalances(finExtras.accounts, cash, enrichedTxs, finExtras.txAccountMap)
  const pendingSplits = summarizePendingSplits(enrichedTxs)

  const handleTransfer = async () =>
  {
    const val = parseBrlNumber(trVal)
    const orig = finExtras.accounts.find((a) => a.id === origId) ?? finExtras.accounts[0]
    const dest = finExtras.accounts.find((a) => a.id === destId) ?? finExtras.accounts[1]
    if (!orig || !dest || orig.id === dest.id || val == null || val <= 0 || trBusy) return
    setTrBusy(true)
    const pairId = `tr-${Date.now().toString(36)}`
    const valTxt = val.toFixed(2).replace('.', ',')
    await addExpenseFromText(`Transferência ${orig.nome} -> ${dest.nome} ${valTxt}`, isGuest, {
      lido: { titulo: `Transferência para ${dest.nome}`, valor: val },
      data: todayIso(),
      tipo: 'despesa',
      accountId: orig.id,
      transferPairId: pairId,
    })
    await addExpenseFromText(`Transferência ${orig.nome} -> ${dest.nome} ${valTxt}`, isGuest, {
      lido: { titulo: `Transferência de ${orig.nome}`, valor: val },
      data: todayIso(),
      tipo: 'receita',
      accountId: dest.id,
      transferPairId: pairId,
    })
    setTrBusy(false)
    setTrVal('')
    setTrOpen(false)
  }

  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.md }}>
        <SectionHeader title="Contas e benefícios (VR/VA)" />
        {finExtras.accounts.length > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
            <View style={{ gap: 2 }}>
              <Text variant="caption" muted>Livre no caixa</Text>
              <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>{formatSaldo(balances.saldoLivreCaixa)}</Text>
            </View>
            <View style={{ gap: 2 }}>
              <Text variant="caption" muted>Reserva</Text>
              <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>{formatSaldo(balances.saldoReserva)}</Text>
            </View>
            <View style={{ gap: 2 }}>
              <Text variant="caption" muted>Benefícios (VR/VA)</Text>
              <Text variant="bodyStrong" color={colors.health} style={{ fontVariant: ['tabular-nums'] }}>{formatSaldo(balances.saldoBeneficios)}</Text>
            </View>
          </View>
        ) : (
          <Text variant="caption" muted>
            Separe VR/VA, reserva ou carteira para o vale-alimentação não se misturar com o saldo livre de boletos.
          </Text>
        )}
        {balances.porConta.map(({ account, saldo }, idx) => (
          <View
            key={account.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              minHeight: 44,
              paddingVertical: 6,
              borderTopWidth: idx > 0 ? 1 : 0,
              borderTopColor: colors.hairline,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text variant="body">{account.nome}</Text>
              <Text variant="caption" muted>{BANK_ACCOUNT_TYPE_LABELS[account.tipo]}</Text>
            </View>
            <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>
              {formatSaldo(saldo)}
            </Text>
            {finExtras.accounts.length > 0 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Remover ${account.nome}`}
                onPress={() => finExtras.removeAccount(account.id)}
                style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 6 }}
              >
                <Text variant="caption" color={colors.inkMuted}>Remover</Text>
              </Pressable>
            ) : null}
          </View>
        ))}

        <View style={{ flexDirection: 'row', gap: 16, flexWrap: 'wrap' }}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setNewOpen((v) => !v)}
            style={{ minHeight: 44, justifyContent: 'center' }}
          >
            <Text variant="caption" color={colors.brandInk}>
              {newOpen ? 'Fechar' : '+ Nova conta ou VR/VA'}
            </Text>
          </Pressable>
          {finExtras.accounts.length >= 2 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() =>
              {
                if (!origId && finExtras.accounts[0]) setOrigId(finExtras.accounts[0].id)
                if (!destId && finExtras.accounts[1]) setDestId(finExtras.accounts[1].id)
                setTrOpen((v) => !v)
              }}
              style={{ minHeight: 44, justifyContent: 'center' }}
            >
              <Text variant="caption" color={colors.brandInk}>
                {trOpen ? 'Cancelar transferência' : 'Transferir entre contas'}
              </Text>
            </Pressable>
          ) : null}
        </View>

        {newOpen ? (
          <View style={{ gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.hairline }}>
            <Field label="Nome da conta" placeholder="Ex.: Alelo VR, Reserva" value={nome} onChangeText={setNome} />
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {ACCOUNT_TYPES.map((t) => (
                <Pressable
                  key={t}
                  accessibilityRole="button"
                  onPress={() => setTipo(t)}
                  style={{
                    minHeight: 40,
                    justifyContent: 'center',
                    paddingHorizontal: 8,
                    borderBottomWidth: tipo === t ? 2 : 0,
                    borderBottomColor: colors.axel,
                  }}
                >
                  <Text variant="caption" color={tipo === t ? colors.ink : colors.inkMuted}>
                    {BANK_ACCOUNT_TYPE_LABELS[t]}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Field label="Saldo inicial (R$)" placeholder="0,00" keyboardType="decimal-pad" value={saldoStr} onChangeText={setSaldoStr} />
              </View>
              <PrimaryButton
                label="Criar"
                size="sm"
                onPress={() =>
                {
                  if (!nome.trim()) return
                  const saldoInicial = parseBrlNumber(saldoStr) ?? 0
                  finExtras.addAccount({ nome: nome.trim(), tipo, saldoInicial })
                  setNome('')
                  setSaldoStr('')
                  setNewOpen(false)
                }}
              />
            </View>
          </View>
        ) : null}

        {trOpen && finExtras.accounts.length >= 2 ? (
          <View style={{ gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.hairline }}>
            <Text variant="caption" muted>Origem</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {finExtras.accounts.map((a) => (
                <Pressable
                  key={`o-${a.id}`}
                  accessibilityRole="button"
                  onPress={() => setOrigId(a.id)}
                  style={{
                    minHeight: 40,
                    justifyContent: 'center',
                    paddingHorizontal: 8,
                    borderBottomWidth: (origId || finExtras.accounts[0]?.id) === a.id ? 2 : 0,
                    borderBottomColor: colors.axel,
                  }}
                >
                  <Text variant="caption" color={(origId || finExtras.accounts[0]?.id) === a.id ? colors.ink : colors.inkMuted}>{a.nome}</Text>
                </Pressable>
              ))}
            </View>
            <Text variant="caption" muted>Destino</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {finExtras.accounts.map((a) => (
                <Pressable
                  key={`d-${a.id}`}
                  accessibilityRole="button"
                  onPress={() => setDestId(a.id)}
                  style={{
                    minHeight: 40,
                    justifyContent: 'center',
                    paddingHorizontal: 8,
                    borderBottomWidth: (destId || finExtras.accounts[1]?.id) === a.id ? 2 : 0,
                    borderBottomColor: colors.axel,
                  }}
                >
                  <Text variant="caption" color={(destId || finExtras.accounts[1]?.id) === a.id ? colors.ink : colors.inkMuted}>{a.nome}</Text>
                </Pressable>
              ))}
            </View>
            <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
              <View style={{ flex: 1 }}>
                <Field label="Valor (R$)" placeholder="100,00" keyboardType="decimal-pad" value={trVal} onChangeText={setTrVal} />
              </View>
              <PrimaryButton label="Transferir" size="sm" loading={trBusy} onPress={() => void handleTransfer()} />
            </View>
          </View>
        ) : null}
      </View>

      <View style={{ gap: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.md }}>
        <SectionHeader title="A receber (divisões)" />
        {pendingSplits.length === 0 ? (
          <Text variant="caption" muted>Nenhum gasto dividido pendente de acerto.</Text>
        ) : pendingSplits.map((row, i) => (
          <View
            key={row.pessoa}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              minHeight: 48,
              paddingVertical: 6,
              borderTopWidth: i > 0 ? 1 : 0,
              borderTopColor: colors.hairline,
            }}
          >
            <View style={{ flex: 1 }}>
              <Text variant="bodyStrong">{row.pessoa}</Text>
              <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                {row.count} {row.count === 1 ? 'lançamento' : 'lançamentos'} · {formatBRL(row.total)}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Marcar recebido de ${row.pessoa}`}
              onPress={() => finExtras.markSplitsSettled(row.txIds)}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}
            >
              <Text variant="caption" color={colors.brandInk}>Marcar recebido</Text>
            </Pressable>
          </View>
        ))}
      </View>
    </View>
  )
}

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
  const isGuest = useAuthStore((s) => s.isGuest)
  const removeContaAPagar = useDataStore((s) => s.removeContaAPagar)
  const [erroApagar, setErroApagar] = useState<string | null>(null)
  const apagarConta = (id: number, titulo: string) =>
    confirmDestructive('Apagar conta?', `${titulo} sai da lista do que pagar.`, () =>
    {
      setErroApagar(null)
      void removeContaAPagar(id, isGuest).then((res) => { if (!res.ok) setErroApagar(res.error || 'Não foi possível apagar') })
    }, 'Apagar')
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
                <Text variant="body" color={colors.health} style={{ fontFamily: 'Roboto_500Medium', fontVariant: ['tabular-nums'] }}>
                  {formatBRL(pos.receitas)}
                </Text>
              </View>
              <View style={{ gap: 2 }}>
                <Text variant="caption" muted>Despesas</Text>
                <Text variant="body" style={{ fontFamily: 'Roboto_500Medium', fontVariant: ['tabular-nums'] }}>
                  {formatBRL(pos.despesas)}
                </Text>
              </View>
              <View style={{ gap: 2 }}>
                <Text variant="caption" muted>Fixas do mês</Text>
                <Text variant="body" style={{ fontFamily: 'Roboto_500Medium', fontVariant: ['tabular-nums'] }}>
                  {formatBRL(pos.fixasMes)}
                </Text>
              </View>
            </View>
            <MultiAccountsAndSplits />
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
          <MultiAccountsAndSplits />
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
            <Text variant="caption" color={colors.brandInk}>Editar</Text>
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
          {erroApagar ? <Text variant="caption" color={colors.danger}>{erroApagar}</Text> : null}
          {bills.length === 0 ? (
            <EmptyState title="Nada a pagar neste mês" body="Cadastre uma conta fixa para acompanhar aqui." />
          ) : (
            <DeskTable
              cols="minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) 140px 48px"
              head={['Conta', 'Vencimento', 'Situação', 'Valor', '']}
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
                      <Pressable
                        key="x"
                        accessibilityRole="button"
                        accessibilityLabel={`Apagar ${bill.titulo}`}
                        onPress={() => apagarConta(bill.id, bill.titulo)}
                        style={{ alignItems: 'flex-end', justifyContent: 'center', minHeight: 32 }}
                      >
                        <Icon name="trash" size={16} weight="regular" color={colors.inkMuted} />
                      </Pressable>,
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
          {erroApagar ? <Text variant="caption" color={colors.danger}>{erroApagar}</Text> : null}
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
                      <Text variant="body" numberOfLines={1} style={{ fontFamily: 'Roboto_500Medium' }}>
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
                    <Text variant="body" style={{ fontFamily: 'Roboto_500Medium', fontVariant: ['tabular-nums'] }}>
                      {formatBRL(bill.valor)}
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Apagar ${bill.titulo}`}
                      onPress={() => apagarConta(bill.id, bill.titulo)}
                      hitSlop={6}
                      style={({ pressed }) => ({ width: 40, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 0.8 })}
                    >
                      <Icon name="trash" size={18} weight="regular" color={colors.inkMuted} />
                    </Pressable>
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
                    <Text variant="body" numberOfLines={1} style={{ fontFamily: 'Roboto_500Medium' }}>
                      {conta.nome}
                    </Text>
                    <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                      Dia {conta.diaVencimento} · {FIXA_URGENCIA_LABELS[meta.urgencia]}
                    </Text>
                  </View>
                  <Text variant="body" style={{ fontFamily: 'Roboto_500Medium', fontVariant: ['tabular-nums'] }}>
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
