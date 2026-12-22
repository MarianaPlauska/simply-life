import { Pressable, View } from 'react-native'
import { useRouter } from 'expo-router'
import {
  cardFaturaAbertaDisplay,
  contasDoMes,
  fixedMeds,
  formatBRL,
  medDayState,
  ymSomar,
} from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useDuePaidStore } from '../../store/duePaidStore'
import { useHealthExtrasStore } from '../../store/healthExtrasStore'
import { useModules } from '../../hooks/useModules'

const NUM = { fontVariant: ['tabular-nums' as const] }

function horaMin(h: string): number
{
  const [a, b] = h.split(':').map(Number)
  return (a || 0) * 60 + (b || 0)
}

/** Início: a próxima conta (até 7 dias) e a próxima dose de hoje, numa faixa só. Some quando não há nenhuma das duas. */
export function HojeDinheiroSaude({ hoje }: { hoje: string })
{
  const { colors, space } = useTheme()
  const router = useRouter()
  const modules = useModules()
  const txs = useDataStore((s) => s.finance)
  const fixas = useDataStore((s) => s.contasFixas)
  const bills = useDataStore((s) => s.contasAPagar)
  const cards = useDataStore((s) => s.financeCards)
  const meds = useDataStore((s) => s.medicamentos)
  const paidKeys = useDuePaidStore((s) => s.keys)
  const logsHoje = useHealthExtrasStore((s) => s.medLogsByDay[hoje]) ?? []

  const ym = hoje.slice(0, 7)
  const conta = modules.group('carteira')
    ? [ym, ymSomar(ym, 1)]
      .flatMap((m) => contasDoMes({
        ym: m,
        fixas,
        bills,
        cards,
        isMonthPaid: (k) => Boolean(paidKeys[k]),
        faturaDe: (c) => cardFaturaAbertaDisplay(c, txs),
        today: hoje,
      }))
      .find((c) => !c.paid && c.daysLeft <= 7)
    : undefined
  const dose = modules.on('meds')
    ? fixedMeds(meds)
      .filter((m) => medDayState(m, logsHoje, hoje).status === 'pendente')
      .sort((a, b) => horaMin(a.horario) - horaMin(b.horario))[0]
    : undefined

  if (!conta && !dose) return null

  const linha = (rotulo: string, texto: string, valor: string | null, href: string, alerta: boolean) => (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(href as never)}
      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'baseline', gap: 8, minHeight: 44, paddingVertical: 6, opacity: pressed ? 0.6 : 1 })}
    >
      <Text variant="caption" color={colors.inkMuted} style={{ width: 64 }}>{rotulo}</Text>
      <Text variant="body" style={{ flex: 1 }} numberOfLines={1}>{texto}</Text>
      {valor ? <Text variant="caption" color={alerta ? colors.danger : colors.inkMuted} style={NUM}>{valor}</Text> : null}
    </Pressable>
  )

  return (
    <View style={{ gap: 0, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
      {conta
        ? linha(
            'Conta',
            `${conta.titulo} · ${formatBRL(conta.valor)}`,
            conta.daysLeft < 0 ? 'Atrasada' : conta.daysLeft === 0 ? 'Hoje' : conta.daysLeft === 1 ? 'Amanhã' : `Em ${conta.daysLeft} dias`,
            '/(tabs)/financeiro',
            conta.daysLeft < 0,
          )
        : null}
      {dose ? linha('Remédio', dose.nome, dose.horario, '/(tabs)/saude', false) : null}
    </View>
  )
}
