import { useEffect, useState } from 'react'
import { View } from 'react-native'
import {
  forgetfulnessReport,
  formatBRL,
  holdIsReady,
  type FinanceCategory,
} from '@simply-life/shared'
import { Text, PrimaryButton } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'
import { useAuthStore } from '../../store/authStore'
import { useCareExtrasStore } from '../../store/careExtrasStore'

const THRESHOLDS = [40, 80, 150]

/** Espera de 24h e o relatório do esquecimento. Os dois são opt-in ou só leitura. */
export function FinanceCareMoney()
{
  const { colors, space } = useTheme()
  const hydrate = useCareExtrasStore((s) => s.hydrate)
  const enabled = useCareExtrasStore((s) => s.impulseEnabled)
  const threshold = useCareExtrasStore((s) => s.impulseThreshold)
  const holds = useCareExtrasStore((s) => s.holds)
  const setEnabled = useCareExtrasStore((s) => s.setImpulseEnabled)
  const setThreshold = useCareExtrasStore((s) => s.setImpulseThreshold)
  const removeHold = useCareExtrasStore((s) => s.removeHold)
  const txs = useDataStore((s) => s.finance) ?? []
  const addExpense = useDataStore((s) => s.addExpenseFromText)
  const addCardSpend = useDataStore((s) => s.addCardSpend)
  const isGuest = useAuthStore((s) => s.isGuest)
  const [msg, setMsg] = useState<string | null>(null)
  const report = forgetfulnessReport(txs)

  useEffect(() =>
  {
    void hydrate()
  }, [hydrate])

  const register = async (id: string) =>
  {
    const hold = useCareExtrasStore.getState().holds.find((item) => item.id === id)
    if (!hold) return
    const res = hold.forma === 'cartao' && hold.cardId
      ? await addCardSpend(hold.cardId, hold.valor, hold.titulo, isGuest, {
        data: hold.data,
        categoria: hold.categoria as FinanceCategory,
        somarFatura: true,
        folderId: hold.folderId ?? undefined,
      })
      : await addExpense(hold.titulo, isGuest, {
        lido: { titulo: hold.titulo, valor: hold.valor },
        categoria: hold.categoria as FinanceCategory,
        data: hold.data,
        formaPagamento: hold.forma === 'boleto' ? 'boleto' : 'debito',
        folderId: hold.folderId ?? undefined,
      })
    if (!res.ok)
    {
      setMsg(res.error || 'Não foi possível registrar agora.')
      return
    }
    removeHold(id)
    setMsg(null)
  }

  return (
    <View style={{ gap: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
        <View style={{ flex: 1, gap: 2 }}>
          <Text variant="section">Espera de 24h</Text>
          <Text variant="caption" muted>
            {enabled ? `Ativa acima de ${formatBRL(threshold)}` : 'Desligada'}
          </Text>
        </View>
        <PrimaryButton
          label={enabled ? 'Desligar' : 'Ligar'}
          variant="link"
          size="sm"
          onPress={() => setEnabled(!enabled)}
        />
      </View>
      {enabled ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 16 }}>
          {THRESHOLDS.map((value) => (
            <PrimaryButton
              key={value}
              label={formatBRL(value)}
              size="sm"
              variant="link"
              onPress={() => setThreshold(value)}
              style={{ opacity: threshold === value ? 1 : 0.55 }}
            />
          ))}
        </View>
      ) : null}
      {holds.map((hold) =>
      {
        const ready = holdIsReady(hold.liberaEm, new Date())
        return (
          <View key={hold.id} style={{ gap: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: colors.hairline }}>
            <Text variant="body" style={{ fontVariant: ['tabular-nums'] }}>{hold.titulo} · {formatBRL(hold.valor)}</Text>
            <Text variant="caption" muted>{ready ? 'Liberado para registrar.' : 'Na espera de 24h.'}</Text>
            <View style={{ flexDirection: 'row', gap: 16 }}>
              <PrimaryButton label="Registrar" size="sm" variant="link" onPress={() => void register(hold.id)} />
              <PrimaryButton label="Desistir" size="sm" variant="link" onPress={() => removeHold(hold.id)} />
            </View>
          </View>
        )
      })}
      {msg ? <Text variant="caption" color={colors.danger}>{msg}</Text> : null}
      {report.length > 0 ? (
        <View style={{ gap: space.sm, paddingTop: space.sm, borderTopWidth: 1, borderTopColor: colors.hairline }}>
          <Text variant="section">Custo do esquecimento</Text>
          {report.map((item, index) => (
            <View key={`${item.kind}-${index}`} style={{ gap: 2 }}>
              <Text variant="body">{item.titulo}</Text>
              <Text variant="caption" muted>{item.detalhe}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}
