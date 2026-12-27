import { useEffect, useState } from 'react'
import { Pressable, ScrollView, TextInput, View } from 'react-native'
import {
  addDaysIso,
  FINANCE_CATEGORY_LABELS,
  formatBRL,
  formatDayPt,
  parseBrlNumber,
  type GastoSugerido,
  type TarefaSugerida,
  type TriagemDoDiario,
} from '@simply-life/shared'
import { Modal } from '../../ui/Modal'
import { Icon, PrimaryButton, Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useWorkspace } from '../../layout/useWorkspace'
import { useDataStore } from '../../store/dataStore'
import { useAuthStore } from '../../store/authStore'

type Tarefa = TarefaSugerida & { on: boolean }
type Gasto = GastoSugerido & { on: boolean; valorTexto: string }

function centavosDoTexto(t: string): number | null
{
  const v = parseBrlNumber(t.trim())
  if (v == null || !Number.isFinite(v) || v <= 0) return null
  return Math.round(v * 100)
}

/** Revisão do que a leitura encontrou: nada é gravado sem marcar e tocar em Gravar. */
export function TriagemSheet({ triagem, hoje, onClose, onGravado }: {
  triagem: TriagemDoDiario | null
  hoje: string
  onClose: () => void
  onGravado: (n: number) => void
})
{
  const { colors, space } = useTheme()
  const { isMobile } = useWorkspace()
  const isGuest = useAuthStore((s) => s.isGuest)
  const addTask = useDataStore((s) => s.addTask)
  const addExpenseFromText = useDataStore((s) => s.addExpenseFromText)
  const [tarefas, setTarefas] = useState<Tarefa[]>([])
  const [gastos, setGastos] = useState<Gasto[]>([])
  const [gravando, setGravando] = useState(false)

  useEffect(() =>
  {
    setTarefas((triagem?.tarefas ?? []).map((t) => ({ ...t, on: true })))
    setGastos((triagem?.gastos ?? []).map((g) => ({ ...g, on: true, valorTexto: (g.valorCentavos / 100).toFixed(2).replace('.', ',') })))
  }, [triagem])

  const escolhidas = tarefas.filter((t) => t.on && t.titulo.trim())
  const escolhidos = gastos.filter((g) => g.on && g.descricao.trim() && centavosDoTexto(g.valorTexto) != null)
  const total = escolhidas.length + escolhidos.length

  const gravar = async () =>
  {
    setGravando(true)
    for (const t of escolhidas)
    {
      await addTask(t.titulo.trim(), isGuest, undefined, { dataVencimento: t.dataSugerida, status: t.coluna })
    }
    for (const g of escolhidos)
    {
      const cents = centavosDoTexto(g.valorTexto)!
      const valor = cents / 100
      await addExpenseFromText(`${g.descricao.trim()} ${valor.toFixed(2).replace('.', ',')}`, isGuest, {
        lido: { titulo: g.descricao.trim(), valor },
        data: g.data,
        tipo: 'despesa',
        categoria: g.categoria,
      })
    }
    setGravando(false)
    onGravado(total)
  }

  const caixa = (on: boolean, onPress: () => void, label: string) => (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: on }} accessibilityLabel={label} onPress={onPress} style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={on ? 'checkbox' : 'square-outline'} size={22} color={on ? colors.ink : colors.inkMuted} />
    </Pressable>
  )
  const campo = { flex: 1, minHeight: 40, color: colors.ink, fontFamily: 'Roboto_500Medium', fontSize: 16 } as const

  return (
    <Modal fullWidth visible={triagem != null} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: isMobile ? 'flex-end' : 'center', alignItems: 'center', padding: isMobile ? 0 : space.lg }}>
        <View style={{ width: '100%', maxWidth: 560, maxHeight: '88%', backgroundColor: colors.canvas, borderTopLeftRadius: 16, borderTopRightRadius: 16, borderBottomLeftRadius: isMobile ? 0 : 16, borderBottomRightRadius: isMobile ? 0 : 16, padding: space.lg, gap: space.md }}>
          <Text variant="section">Revisar antes de gravar</Text>
          <ScrollView contentContainerStyle={{ gap: space.lg }}>
            {tarefas.length ? (
              <View>
                <Text variant="label" muted style={{ paddingBottom: space.xs }}>Tarefas</Text>
                {tarefas.map((t, i) => (
                  <View key={`t${i}`} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.hairline, opacity: t.on ? 1 : 0.55 }}>
                    {caixa(t.on, () => setTarefas((xs) => xs.map((x, j) => (j === i ? { ...x, on: !x.on } : x))), t.titulo)}
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <TextInput value={t.titulo} onChangeText={(v) => setTarefas((xs) => xs.map((x, j) => (j === i ? { ...x, titulo: v } : x)))} accessibilityLabel="Título da tarefa" style={campo} />
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Pressable accessibilityRole="button" accessibilityLabel="Um dia antes" disabled={!t.dataSugerida || t.dataSugerida <= hoje} onPress={() => setTarefas((xs) => xs.map((x, j) => (j === i && x.dataSugerida ? { ...x, dataSugerida: addDaysIso(x.dataSugerida, -1) } : x)))} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }} hitSlop={4}>
                          <Icon name="chevron-back" size={16} color={colors.inkMuted} />
                        </Pressable>
                        <Text variant="caption" style={{ fontVariant: ['tabular-nums'] }}>{t.dataSugerida ? formatDayPt(t.dataSugerida) : 'Sem data'}</Text>
                        <Pressable accessibilityRole="button" accessibilityLabel="Um dia depois" onPress={() => setTarefas((xs) => xs.map((x, j) => (j === i ? { ...x, dataSugerida: addDaysIso(x.dataSugerida ?? hoje, x.dataSugerida ? 1 : 0) } : x)))} style={{ width: 36, height: 36, alignItems: 'center', justifyContent: 'center' }} hitSlop={4}>
                          <Icon name="chevron-forward" size={16} color={colors.inkMuted} />
                        </Pressable>
                      </View>
                      {t.justificativaCurta ? <Text variant="caption" muted>{t.justificativaCurta}</Text> : null}
                    </View>
                  </View>
                ))}
              </View>
            ) : null}
            {gastos.length ? (
              <View>
                <Text variant="label" muted style={{ paddingBottom: space.xs }}>Gastos</Text>
                {gastos.map((g, i) =>
                {
                  const cents = centavosDoTexto(g.valorTexto)
                  return (
                    <View key={`g${i}`} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 4, paddingVertical: 6, borderTopWidth: 1, borderTopColor: colors.hairline, opacity: g.on ? 1 : 0.55 }}>
                      {caixa(g.on, () => setGastos((xs) => xs.map((x, j) => (j === i ? { ...x, on: !x.on } : x))), g.descricao)}
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <TextInput value={g.descricao} onChangeText={(v) => setGastos((xs) => xs.map((x, j) => (j === i ? { ...x, descricao: v } : x)))} accessibilityLabel="Descrição do gasto" style={campo} />
                          <Text variant="body" muted>R$</Text>
                          <TextInput
                            value={g.valorTexto}
                            onChangeText={(v) => setGastos((xs) => xs.map((x, j) => (j === i ? { ...x, valorTexto: v } : x)))}
                            keyboardType="decimal-pad"
                            accessibilityLabel="Valor do gasto"
                            style={{ minWidth: 88, minHeight: 40, textAlign: 'right', color: cents == null ? colors.danger : colors.ink, fontFamily: 'Roboto_500Medium', fontSize: 16, fontVariant: ['tabular-nums'] }}
                          />
                        </View>
                        <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
                          {`${FINANCE_CATEGORY_LABELS[g.categoria] ?? g.categoria} · ${formatDayPt(g.data)}${cents == null ? ' · valor inválido' : ''}`}
                        </Text>
                      </View>
                    </View>
                  )
                })}
              </View>
            ) : null}
          </ScrollView>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm }}>
            <PrimaryButton label="Cancelar" variant="link" size="sm" onPress={onClose} />
            <PrimaryButton
              label={total ? `Gravar ${total} ${total === 1 ? 'item' : 'itens'}` : 'Nada marcado'}
              size="sm"
              disabled={!total || gravando}
              loading={gravando}
              onPress={() => void gravar()}
            />
          </View>
          {escolhidos.length ? (
            <Text variant="micro" muted style={{ fontVariant: ['tabular-nums'] }}>
              {`Gastos marcados: ${formatBRL(escolhidos.reduce((s, g) => s + centavosDoTexto(g.valorTexto)!, 0) / 100)}`}
            </Text>
          ) : null}
        </View>
      </View>
    </Modal>
  )
}
