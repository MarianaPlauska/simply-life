import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Modal } from '../../ui/Modal'
import {
  BALANCE_TONE_LABEL,
  balanceRunway,
  computeSaldoDisponivel,
  currentMonthLabel,
  formatBRL,
  localTodayIso,
  parseBrlNumber,
  type BalanceTone,
} from '@simply-life/shared'
import { CloseButton, Field, PrimaryButton, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useAccents } from '../../theme/useAccents'
import { useDataStore } from '../../store/dataStore'
import { useAuthStore } from '../../store/authStore'
import { confirmDestructive } from '../../lib/confirmDestructive'
import { useWebDesk } from '../dashboard/web/webBox'
import { WebHoverable } from '../dashboard/web/WebHoverable'
import { webStyle } from '../dashboard/web/webStyle'
import { WEB_DISPLAY_FONT } from '../dashboard/web/webTypography'
import { useDeskBigNumber } from './desk/deskLayout'

/**
 * Saldo da conta corrente, separado dos cartões.
 * Bloco plano sobre o fundo petróleo, com ações textuais sem caixa.
 */
export function FinanceBalancePanel()
{
  const { colors, space, radius } = useTheme()
  const accents = useAccents()
  const isGuest = useAuthStore((s) => s.isGuest)
  const txs = useDataStore((s) => s.finance)
  const cash = useDataStore((s) => s.cashAccount)
  const fixas = useDataStore((s) => s.contasFixas)
  const setCurrentBalance = useDataStore((s) => s.setCurrentBalance)
  const resetCurrentMonth = useDataStore((s) => s.resetCurrentMonth)
  const pos = computeSaldoDisponivel(cash, txs, fixas)
  const runway = balanceRunway({ disponivel: pos.disponivel, saldoInicial: cash.saldoInicial, txs, fixasMes: pos.fixasMes })
  const [open, setOpen] = useState(false)
  const [value, setValue] = useState('')
  const [msg, setMsg] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [resetting, setResetting] = useState(false)
  const [resetErr, setResetErr] = useState<string | null>(null)
  const desk = useWebDesk()
  const bigNumber = useDeskBigNumber()

  const toneColor: Record<BalanceTone, string> = {
    sem_dados: colors.inkFaint,
    tranquilo: accents.data,
    atencao: colors.attention,
    apertado: colors.attention,
    negativo: colors.danger,
  }
  const tint = toneColor[runway.tone]
  const noData = runway.tone === 'sem_dados'
  const mesAtual = localTodayIso().slice(0, 7)
  const countMes = txs.filter((t) => String(t.data ?? '').slice(0, 7) === mesAtual).length
  const podeRecomecar = countMes > 0 || cash.saldoInicial !== 0

  const detail = noData
    ? 'Informe quanto tem hoje na conta para acompanhar o mês.'
    : runway.tone === 'negativo'
      ? 'O saldo passou do zero.'
      : runway.days != null
        ? `Ritmo para ${runway.days} dia${runway.days === 1 ? '' : 's'}.`
        : 'Sem gastos no mês ainda.'

  const openSheet = () =>
  {
    setValue(noData ? '' : pos.disponivel.toFixed(2).replace('.', ','))
    setMsg(null)
    setOpen(true)
  }

  const confirmarRecomecar = () =>
  {
    if (resetting) return
    const mes = currentMonthLabel()
    const body = countMes > 0
      ? `Apaga ${countMes} ${countMes === 1 ? 'lançamento' : 'lançamentos'} de ${mes} e zera o saldo inicial.`
      : `Zera o saldo inicial de ${mes}.`
    confirmDestructive(
      'Recomeçar o mês',
      body,
      () =>
      {
        setResetting(true)
        setResetErr(null)
        void resetCurrentMonth(isGuest).then((res) =>
        {
          setResetting(false)
          if (!res.ok) setResetErr(res.error ?? 'Não foi possível recomeçar o mês.')
        })
      },
      'Recomeçar',
    )
  }

  const save = async () =>
  {
    const v = parseBrlNumber(value)
    if (v == null)
    {
      setMsg('Digite um valor, por exemplo 1.250,00.')
      return
    }
    setSaving(true)
    const res = await setCurrentBalance(v, isGuest)
    setSaving(false)
    if (!res.ok)
    {
      setMsg(res.error ?? 'Não consegui salvar.')
      return
    }
    setOpen(false)
  }

  const acoesTexto = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
      <WebHoverable
        onPress={openSheet}
        accessibilityLabel="Ajustar saldo da conta"
        style={(hovered) => webStyle({
          minHeight: 44,
          justifyContent: 'center',
          cursor: 'pointer',
          opacity: hovered ? 0.75 : 1,
        })}
      >
        <Text variant="caption" color={colors.axel} style={{ fontFamily: 'Lexend_500Medium' }}>
          Ajustar
        </Text>
      </WebHoverable>
      {podeRecomecar ? (
        <WebHoverable
          onPress={confirmarRecomecar}
          accessibilityLabel="Recomeçar o mês"
          style={(hovered) => webStyle({
            minHeight: 44,
            justifyContent: 'center',
            cursor: 'pointer',
            opacity: resetting ? 0.5 : hovered ? 0.75 : 1,
          })}
        >
          <Text variant="caption" color={colors.inkMuted}>
            {resetting ? 'Limpando...' : 'Recomeçar o mês'}
          </Text>
        </WebHoverable>
      ) : null}
    </View>
  )

  return (
    <>
      <View style={{ gap: 12 }}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
            <Text variant="section" style={{ fontSize: desk ? 19 : 16, lineHeight: desk ? 26 : 22 }}>
              Saldo da conta
            </Text>
            <Text variant="caption" muted>
              {currentMonthLabel()}
            </Text>
          </View>
          {acoesTexto}
        </View>

        <Text
          style={desk
            ? { fontFamily: WEB_DISPLAY_FONT, ...bigNumber, color: colors.ink, fontVariant: ['tabular-nums'] }
            : { fontFamily: 'Lexend_600SemiBold', fontSize: 30, lineHeight: 36, color: colors.ink, fontVariant: ['tabular-nums'] }}
        >
          {noData ? 'Informe seu saldo' : formatBRL(pos.disponivel)}
        </Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <Text variant="caption" color={tint} style={{ fontFamily: 'Lexend_500Medium' }}>
            {BALANCE_TONE_LABEL[runway.tone]}
          </Text>
          <Text variant="caption" muted style={{ flexShrink: 1 }}>
            {detail}
          </Text>
        </View>

        {resetErr ? (
          <Text variant="caption" color={colors.danger}>
            {resetErr}
          </Text>
        ) : null}

        {!noData ? (
          <View
            style={{
              flexDirection: 'row',
              columnGap: 32,
              rowGap: 8,
              flexWrap: 'wrap',
              paddingTop: 12,
              borderTopWidth: 1,
              borderTopColor: colors.hairline,
            }}
          >
            <View style={{ gap: 2 }}>
              <Text variant="caption" muted>Entrou no mês</Text>
              <Text variant="body" color={colors.health} style={{ fontFamily: 'Lexend_500Medium', fontVariant: ['tabular-nums'] }}>
                {formatBRL(pos.receitas)}
              </Text>
            </View>
            <View style={{ gap: 2 }}>
              <Text variant="caption" muted>Saiu da conta</Text>
              <Text variant="body" style={{ fontFamily: 'Lexend_500Medium', fontVariant: ['tabular-nums'] }}>
                {formatBRL(pos.despesas)}
              </Text>
            </View>
          </View>
        ) : null}
      </View>

      <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: colors.overlay }} onPress={() => setOpen(false)} accessibilityLabel="Fechar" />
        <View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: radius.sheet,
            borderTopRightRadius: radius.sheet,
            padding: space.lg,
            paddingBottom: space.xl,
            gap: space.md,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text variant="section">Saldo de hoje</Text>
              <Text variant="caption" muted>
                Quanto tem agora na conta corrente.
              </Text>
            </View>
            <CloseButton onPress={() => setOpen(false)} />
          </View>
          <Field
            label="Saldo (R$)"
            keyboardType="decimal-pad"
            value={value}
            onChangeText={setValue}
            placeholder="1.250,00"
            autoFocus
          />
          {msg ? <Text variant="caption" color={colors.danger}>{msg}</Text> : null}
          <PrimaryButton label="Salvar saldo" loading={saving} onPress={() => void save()} />
        </View>
      </Modal>
    </>
  )
}
