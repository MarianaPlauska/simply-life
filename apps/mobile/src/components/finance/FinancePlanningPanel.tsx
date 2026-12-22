import { useCallback, useEffect, useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import {
  computeCategoryEnvelopes,
  financeCategoryColor,
  formatBRL,
  localTodayIso,
  monthlyProvisionTotal,
  parseBrlNumber,
} from '@simply-life/shared'
import {
  Text,
  SectionHeader,
  EmptyState,
  PrimaryButton,
  Field,
} from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuthStore } from '../../store/authStore'
import { useCategoryMetaStore } from '../../store/categoryMetaStore'
import { useDataStore } from '../../store/dataStore'
import { applyFinanceExtras, useFinanceExtrasStore } from '../../store/financeExtrasStore'
import { visibleCategoryIds } from '../../lib/categoryMeta'
import {
  fetchBudgetPlanning,
  upsertBudgetLimit,
  type MobileBudgetCategory,
} from '../../lib/sync/financeBudgets'
import { InvitePartnerCard } from './InvitePartnerCard'
import { friendlyError } from '../../lib/friendlyError'

const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

/** Hub Orçamentos — limites por categoria em linhas planas com divisórias 1px. */
export function FinancePlanningPanel()
{
  const { colors, space, radius, chart } = useTheme()
  const resolveCat = useCategoryMetaStore((s) => s.resolve)
  const catMap = useCategoryMetaStore((s) => s.map)
  const hydrateCats = useCategoryMetaStore((s) => s.hydrate)
  const rawTxs = useDataStore((s) => s.finance)
  const finExtras = useFinanceExtrasStore()
  const hydrateExtras = useFinanceExtrasStore((s) => s.hydrate)
  useEffect(() =>
  {
    void hydrateCats()
    void hydrateExtras()
  }, [hydrateCats, hydrateExtras])
  const isGuest = useAuthStore((s) => s.isGuest)
  const [monthOffset, setMonthOffset] = useState(0)
  const [rows, setRows] = useState<MobileBudgetCategory[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [editingId, setEditingId] = useState<number | null>(null)
  const [limitText, setLimitText] = useState('')
  const [savingLimit, setSavingLimit] = useState(false)
  const [envCat, setEnvCat] = useState('alimentacao')
  const [envVal, setEnvVal] = useState('')
  const [provTitulo, setProvTitulo] = useState('')
  const [provValor, setProvValor] = useState('')
  const [provMes, setProvMes] = useState('1')

  const saveLimit = async (id: number) =>
  {
    const valor = parseBrlNumber(limitText) ?? (limitText.trim() === '0' ? 0 : null)
    if (valor == null) return
    setSavingLimit(true)
    try
    {
      await upsertBudgetLimit(id, valor)
      setEditingId(null)
      setLimitText('')
      await reload()
    }
    catch (e)
    {
      setError(friendlyError(e, 'Não consegui salvar o limite'))
    }
    finally
    {
      setSavingLimit(false)
    }
  }

  const view = useMemo(() =>
  {
    const now = new Date()
    return new Date(now.getFullYear(), now.getMonth() + monthOffset, 1)
  }, [monthOffset])

  const monthLabel = `${MONTHS[view.getMonth()]} ${view.getFullYear()}`

  const reload = useCallback(async () =>
  {
    if (isGuest)
    {
      setRows([])
      setLoading(false)
      setError('Entre com sua conta para ver e editar orçamentos.')
      return
    }
    setLoading(true)
    setError(null)
    try
    {
      const data = await fetchBudgetPlanning(monthOffset)
      setRows(data)
    }
    catch (e)
    {
      setError(friendlyError(e, 'Falha ao carregar orçamentos'))
    }
    finally
    {
      setLoading(false)
    }
  }, [isGuest, monthOffset])

  useEffect(() =>
  {
    void reload()
  }, [reload])

  const tracked = rows.filter((r) => r.limite > 0)
  const totalLimit = tracked.reduce((s, r) => s + r.limite, 0)
  const totalSpent = tracked.reduce((s, r) => s + r.gasto, 0)
  const remaining = Math.max(0, totalLimit - totalSpent)
  const overallPct = totalLimit > 0 ? Math.min(100, (totalSpent / totalLimit) * 100) : 0
  const alertRows = rows.filter((r) => r.limite > 0 && r.gasto / r.limite >= 0.8)

  return (
    <View style={{ gap: space.md }}>
      <View style={{ gap: space.md, paddingBottom: space.md, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
        <SectionHeader title="Planejamento mensal" />
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <PrimaryButton
            label="Ant"
            variant="link"
            size="sm"
            disabled={monthOffset <= -5}
            onPress={() => setMonthOffset((m) => m - 1)}
          />
          <Text variant="bodyStrong" style={{ fontVariant: ['tabular-nums'] }}>{monthLabel}</Text>
          <PrimaryButton
            label="Próx"
            variant="link"
            size="sm"
            disabled={monthOffset >= 5}
            onPress={() => setMonthOffset((m) => m + 1)}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text variant="caption" muted>Disponível no orçamento</Text>
          <Text variant="hero" color={colors.ink} style={{ fontSize: 28, fontVariant: ['tabular-nums'] }}>
            {formatBRL(remaining)}
          </Text>
          <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
            {tracked.length > 0
              ? `${formatBRL(totalSpent)} de ${formatBRL(totalLimit)} · ${overallPct.toFixed(0)}%`
              : 'Defina limites nas categorias'}
          </Text>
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
                width: `${overallPct}%`,
                height: '100%',
                backgroundColor:
                  overallPct >= 100
                    ? colors.danger
                    : overallPct >= 80
                      ? colors.attention
                      : colors.finance,
              }}
            />
          </View>
        </View>

        {monthOffset === 0 && alertRows.length > 0 && (
          <View style={{ gap: 4, paddingTop: 10, borderTopWidth: 1, borderTopColor: colors.hairline }}>
            <Text variant="caption" color={colors.brandInk} style={{ fontFamily: 'Lexend_500Medium' }}>
              Atenção
            </Text>
            {alertRows.slice(0, 3).map((r) =>
            {
              const pct = Math.round((r.gasto / r.limite) * 100)
              return (
                <Text key={r.id} variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                  {pct >= 100
                    ? `${r.nome} passou do limite (${pct}%)`
                    : `${r.nome} em ${pct}% do limite`}
                </Text>
              )
            })}
          </View>
        )}
      </View>

      {loading ? (
        <Text variant="body" muted>Carregando…</Text>
      ) : error ? (
        <EmptyState title="Orçamentos" body={error} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Sem categorias"
          body="Toque em uma categoria para definir um limite."
        />
      ) : (
        <View style={{ gap: space.sm }}>
          <SectionHeader title="Por categoria" />
          {rows.map((r, i) =>
          {
            void catMap
            const catColor = r.slug
              ? financeCategoryColor(resolveCat(r.slug).color, chart, r.slug)
              : financeCategoryColor(r.cor, chart, null, i)
            const pct = r.limite > 0 ? Math.min(100, (r.gasto / r.limite) * 100) : 0
            return (
              <View
                key={r.id}
                style={{
                  gap: 6,
                  paddingVertical: 10,
                  borderTopWidth: i > 0 ? 1 : 0,
                  borderTopColor: colors.hairline,
                }}
              >
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
                  <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
                    {r.nome}
                  </Text>
                  <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                    {formatBRL(r.gasto)}
                    {r.limite > 0 ? ` / ${formatBRL(r.limite)}` : ''}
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
                      backgroundColor:
                        pct >= 100
                          ? colors.danger
                          : pct >= 80
                            ? colors.attention
                            : catColor,
                    }}
                  />
                </View>
                {editingId === r.id ? (
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
                    <View style={{ flex: 1 }}>
                      <Field
                        label={`Limite mensal (${r.nome})`}
                        placeholder="Ex.: 600"
                        keyboardType="decimal-pad"
                        value={limitText}
                        onChangeText={setLimitText}
                      />
                    </View>
                    <PrimaryButton label="Salvar" size="sm" loading={savingLimit} onPress={() => void saveLimit(r.id)} />
                  </View>
                ) : (
                  <PrimaryButton
                    label={r.limite > 0 ? 'Mudar limite' : 'Definir limite'}
                    variant="link"
                    size="sm"
                    onPress={() =>
                    {
                      setEditingId(r.id)
                      setLimitText(r.limite > 0 ? String(r.limite).replace('.', ',') : '')
                    }}
                  />
                )}
              </View>
            )
          })}
        </View>
      )}

      <View style={{ gap: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.md }}>
        <SectionHeader title="Tetos por categoria (neste aparelho)" />
        {(() =>
        {
          const currentYm = localTodayIso().slice(0, 7)
          const enrichedTxs = applyFinanceExtras(rawTxs, finExtras)
          const catIds = visibleCategoryIds(catMap)
          const labels = Object.fromEntries(catIds.map((id) => [id, resolveCat(id).label]))
          const envs = computeCategoryEnvelopes(enrichedTxs, finExtras.categoryLimits, currentYm, labels)
          return (
            <View style={{ gap: space.sm }}>
              {envs.length === 0 ? (
                <Text variant="caption" muted>
                  Defina um teto por categoria para acompanhar quanto ainda resta no mês.
                </Text>
              ) : envs.map((env, i) => (
                <View
                  key={env.categoria}
                  style={{
                    gap: 4,
                    paddingVertical: 8,
                    borderTopWidth: i > 0 ? 1 : 0,
                    borderTopColor: colors.hairline,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>{env.label}</Text>
                    <Text
                      variant="caption"
                      color={env.restante < 0 ? colors.danger : env.pct >= 80 ? colors.attention : colors.health}
                      style={{ fontVariant: ['tabular-nums'] }}
                    >
                      {env.restante >= 0 ? `Restam ${formatBRL(env.restante)}` : `Passou ${formatBRL(Math.abs(env.restante))}`}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                      {formatBRL(env.usado)} de {formatBRL(env.teto)} ({env.pct}%)
                    </Text>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => finExtras.setCategoryLimit(env.categoria, null)}
                      style={{ minHeight: 36, justifyContent: 'center', paddingHorizontal: 4 }}
                    >
                      <Text variant="caption" color={colors.inkMuted}>Remover</Text>
                    </Pressable>
                  </View>
                </View>
              ))}
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {catIds.map((id) =>
                {
                  const active = envCat === id
                  return (
                    <Pressable
                      key={id}
                      accessibilityRole="button"
                      onPress={() => setEnvCat(id)}
                      style={{
                        minHeight: 38,
                        justifyContent: 'center',
                        paddingHorizontal: 8,
                        borderBottomWidth: active ? 2 : 0,
                        borderBottomColor: colors.axel,
                      }}
                    >
                      <Text variant="caption" color={active ? colors.ink : colors.inkMuted}>
                        {resolveCat(id).label}
                      </Text>
                    </Pressable>
                  )
                })}
              </View>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
                <View style={{ flex: 1 }}>
                  <Field
                    label={`Teto mensal (${resolveCat(envCat).label})`}
                    placeholder="Ex.: 800"
                    keyboardType="decimal-pad"
                    value={envVal}
                    onChangeText={setEnvVal}
                  />
                </View>
                <PrimaryButton
                  label="Definir"
                  size="sm"
                  onPress={() =>
                  {
                    const v = parseBrlNumber(envVal)
                    if (v != null && v > 0)
                    {
                      finExtras.setCategoryLimit(envCat, v)
                      setEnvVal('')
                    }
                  }}
                />
              </View>
            </View>
          )
        })()}
      </View>

      <View style={{ gap: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.md }}>
        <SectionHeader title="Despesas anuais previstas" />
        <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
          Reserva mensal considerada na projeção: {formatBRL(monthlyProvisionTotal(finExtras.annualProvisions))}/mês
        </Text>
        {finExtras.annualProvisions.map((p, i) => (
          <View
            key={p.id}
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              paddingVertical: 8,
              borderTopWidth: i > 0 ? 1 : 0,
              borderTopColor: colors.hairline,
            }}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="body">{p.titulo}</Text>
              <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                {formatBRL(p.valorAnual)}/ano · {MONTHS[(Math.max(1, Math.min(12, p.mesVencimento)) - 1)] ?? 'Jan'} ({formatBRL(p.valorAnual / 12)}/mês)
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => finExtras.removeAnnualProvision(p.id)}
              style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 8 }}
            >
              <Text variant="caption" color={colors.danger}>Remover</Text>
            </Pressable>
          </View>
        ))}
        <View style={{ gap: 8 }}>
          <Field label="Nova provisão anual" placeholder="Ex.: IPVA, Seguro, IPTU" value={provTitulo} onChangeText={setProvTitulo} />
          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-end' }}>
            <View style={{ flex: 1 }}>
              <Field label="Valor anual (R$)" placeholder="1200" keyboardType="decimal-pad" value={provValor} onChangeText={setProvValor} />
            </View>
            <View style={{ width: 96 }}>
              <Field label="Mês (1-12)" placeholder="1" keyboardType="number-pad" value={provMes} onChangeText={setProvMes} />
            </View>
            <PrimaryButton
              label="Adicionar"
              size="sm"
              onPress={() =>
              {
                const val = parseBrlNumber(provValor)
                const mes = Math.max(1, Math.min(12, Math.round(Number(provMes) || 1)))
                if (provTitulo.trim() && val != null && val > 0)
                {
                  finExtras.addAnnualProvision({ titulo: provTitulo.trim(), valorAnual: val, mesVencimento: mes })
                  setProvTitulo('')
                  setProvValor('')
                }
              }}
            />
          </View>
        </View>
      </View>

      <InvitePartnerCard />
    </View>
  )
}
