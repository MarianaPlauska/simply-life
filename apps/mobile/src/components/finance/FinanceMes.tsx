import { useMemo, useState } from 'react'
import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  cardFaturaAbertaDisplay,
  contasDoMes,
  formatBRL,
  localTodayIso,
  monthNamePt,
  rankCategoriesBySpend,
  totalAPagar,
  ymSomar,
  type ContaDoMes,
} from '@simply-life/shared'
import { Text } from '../../ui'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useDuePaidStore } from '../../store/duePaidStore'
import { useAuthStore } from '../../store/authStore'
import { useFinanceExtrasStore } from '../../store/financeExtrasStore'

const NUM = { fontVariant: ['tabular-nums' as const] }

/**
 * Carteira, bloco Mês: trocar de mês, o que falta pagar em ordem de vencimento
 * e quanto foi em cada categoria (com a barra do teto, quando há).
 */
export function FinanceMes()
{
  const { colors, chart, space } = useTheme()
  const router = useRouter()
  const isGuest = useAuthStore((s) => s.isGuest)
  const txs = useDataStore((s) => s.finance)
  const fixas = useDataStore((s) => s.contasFixas)
  const bills = useDataStore((s) => s.contasAPagar)
  const cards = useDataStore((s) => s.financeCards)
  const toggleBillPaid = useDataStore((s) => s.toggleBillPaid)
  const paidKeys = useDuePaidStore((s) => s.keys)
  const limits = useFinanceExtrasStore((s) => s.categoryLimits)
  const hoje = localTodayIso()
  const ymHoje = hoje.slice(0, 7)
  const [ym, setYm] = useState(ymHoje)
  const [pagando, setPagando] = useState<string | null>(null)

  const contas = useMemo(
    () => contasDoMes({
      ym,
      fixas,
      bills,
      cards,
      isMonthPaid: (k) => Boolean(paidKeys[k]),
      faturaDe: (c) => cardFaturaAbertaDisplay(c, txs),
      today: hoje,
    }),
    [ym, fixas, bills, cards, paidKeys, txs, hoje],
  )
  const categorias = useMemo(
    () => rankCategoriesBySpend(txs.filter((t) => String(t.data ?? '').slice(0, 7) === ym), undefined, chart),
    [txs, ym, chart],
  )
  const maior = Math.max(1, ...categorias.map((c) => Math.max(c.total, limits[c.categoria] ?? 0)))
  const aberto = totalAPagar(contas)
  // mês que ainda não chegou: só mostra; pagar adiantado fica na tela de Contas
  const podeMarcar = ym <= ymHoje
  const ano = ym.slice(0, 4) !== ymHoje.slice(0, 4) ? ` de ${ym.slice(0, 4)}` : ''
  const nomeMes = monthNamePt(ym)

  const marcar = async (c: ContaDoMes) =>
  {
    if (pagando) return
    setPagando(c.key)
    await toggleBillPaid(c, isGuest)
    setPagando(null)
  }

  const seta = (dir: -1 | 1) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dir < 0 ? 'Mês anterior' : 'Próximo mês'}
      onPress={() => setYm((v) => ymSomar(v, dir))}
      hitSlop={6}
      style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}
    >
      <Icon name={dir < 0 ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.inkMuted} />
    </Pressable>
  )

  return (
    <View style={{ gap: space.lg }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: 4 }}>
        {seta(-1)}
        <Pressable onPress={() => setYm(ymHoje)} accessibilityRole="button" accessibilityLabel="Voltar para este mês" style={{ minHeight: 44, justifyContent: 'center' }}>
          <Text variant="bodyStrong">{nomeMes.charAt(0).toUpperCase() + nomeMes.slice(1)}{ano}</Text>
        </Pressable>
        {seta(1)}
      </View>

      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text variant="caption" color={colors.inkMuted}>A pagar</Text>
          {aberto > 0 ? <Text variant="caption" color={colors.inkMuted} style={NUM}>{formatBRL(aberto)} em aberto</Text> : null}
        </View>
        {contas.length === 0 ? (
          <Text variant="body" color={colors.inkMuted} style={{ paddingVertical: 10 }}>Nenhuma conta neste mês.</Text>
        ) : contas.map((c) => (
          <View key={c.key} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 56, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: Boolean(c.paid), disabled: !podeMarcar }}
              accessibilityLabel={c.paid ? `${c.titulo} paga. Desmarcar` : `Marcar ${c.titulo} como paga`}
              disabled={!podeMarcar || pagando === c.key}
              onPress={() => void marcar(c)}
              style={{ width: 44, height: 48, justifyContent: 'center', opacity: podeMarcar ? 1 : 0.4 }}
            >
              <View
                style={{
                  width: 22,
                  height: 22,
                  borderRadius: 11,
                  borderWidth: 1.5,
                  borderColor: c.paid ? colors.done : colors.hairlineStrong,
                  backgroundColor: c.paid ? colors.done : 'transparent',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                {c.paid ? <Icon name="checkmark" size={14} color={colors.canvas} /> : null}
              </View>
            </Pressable>
            <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
              <Text variant="body" numberOfLines={1} color={c.paid ? colors.inkMuted : colors.ink}>{c.titulo}</Text>
              <Text variant="caption" color={!c.paid && c.dueIso < hoje ? colors.danger : colors.inkMuted} numberOfLines={1}>
                {c.detalhe}
              </Text>
            </View>
            <Text variant="body" color={c.paid ? colors.inkMuted : colors.ink} style={NUM}>{formatBRL(c.valor)}</Text>
          </View>
        ))}
      </View>

      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' }}>
          <Text variant="caption" color={colors.inkMuted}>Por categoria</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push('/financas/orcamentos' as never)} hitSlop={6} style={{ minHeight: 36, justifyContent: 'center' }}>
            <Text variant="caption" color={colors.brandInk}>Tetos</Text>
          </Pressable>
        </View>
        {categorias.length === 0 ? (
          <Text variant="body" color={colors.inkMuted} style={{ paddingVertical: 10 }}>Nenhum gasto neste mês.</Text>
        ) : categorias.slice(0, 6).map((c) =>
        {
          const teto = limits[c.categoria] ?? 0
          const passou = teto > 0 && c.total > teto
          return (
            <View key={c.categoria} style={{ gap: 6, paddingVertical: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
                <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>{c.label}</Text>
                <Text variant="body" style={NUM}>{formatBRL(c.total)}</Text>
                {teto > 0 ? (
                  <Text variant="caption" color={passou ? colors.attention : colors.inkMuted} style={NUM}>
                    de {formatBRL(teto)}
                  </Text>
                ) : null}
              </View>
              <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.fill, overflow: 'hidden' }}>
                {/* com teto, a barra é o teto; sem teto, a maior categoria do mês */}
                <View
                  style={{
                    height: 6,
                    width: `${Math.min(100, Math.round((c.total / (teto > 0 ? teto : maior)) * 100))}%`,
                    backgroundColor: passou ? colors.attention : c.color,
                  }}
                />
              </View>
            </View>
          )
        })}
      </View>

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/financas/planilha' as never)}
        style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44, opacity: pressed ? 0.6 : 1 })}
      >
        <Icon name="download-outline" size={16} color={colors.brandInk} />
        <Text variant="label" color={colors.brandInk}>Importar extrato do banco (.OFX ou .CSV)</Text>
      </Pressable>
    </View>
  )
}
