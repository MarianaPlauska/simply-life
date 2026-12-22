import { useState } from 'react'
import { Pressable, View } from 'react-native'
import { Text, PrimaryButton, Field, Icon } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useDataStore } from '../../store/dataStore'

/** `collapsed`: começa como um atalho textual, o formulário abre ao tocar (quando já há metas). */
export function FinanceGoalWizard({ collapsed = false }: { collapsed?: boolean } = {})
{
  const { space, colors } = useTheme()
  const addFinanceGoal = useDataStore((s) => s.addFinanceGoal)
  const [titulo, setTitulo] = useState('')
  const [meta, setMeta] = useState('')
  const [msg, setMsg] = useState('')
  const [open, setOpen] = useState(!collapsed)

  if (!open)
  {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Nova meta"
        onPress={() => setOpen(true)}
        style={({ pressed }) => ({
          flexDirection: 'row',
          alignItems: 'center',
          gap: 6,
          minHeight: 44,
          paddingTop: space.sm,
          borderTopWidth: 1,
          borderTopColor: colors.hairline,
          opacity: pressed ? 0.65 : 1,
        })}
      >
        <Icon name="add" size={16} weight="regular" color={colors.brandInk} />
        <Text variant="label" color={colors.brandInk} style={{ fontFamily: 'Lexend_500Medium' }}>
          Nova meta
        </Text>
      </Pressable>
    )
  }

  return (
    <View style={{ gap: space.md, paddingTop: space.md, borderTopWidth: 1, borderTopColor: colors.hairline }}>
      <Text variant="section">Nova meta</Text>
      <Field label="Nome" value={titulo} onChangeText={setTitulo} placeholder="Reserva de viagem" />
      <Field
        label="Valor alvo"
        keyboardType="decimal-pad"
        value={meta}
        onChangeText={setMeta}
        placeholder="5000"
      />
      <PrimaryButton
        label="Criar meta"
        onPress={() =>
        {
          const v = Number(meta.replace(',', '.'))
          if (!titulo.trim() || !Number.isFinite(v) || v <= 0)
          {
            setMsg('Informe nome e valor')
            return
          }
          addFinanceGoal(titulo, v)
          setTitulo('')
          setMeta('')
          setMsg('Meta criada')
          if (collapsed) setOpen(false)
        }}
      />
      {collapsed ? (
        <PrimaryButton label="Cancelar" variant="link" onPress={() => { setOpen(false); setMsg('') }} />
      ) : null}
      {msg ? (
        <Text variant="caption" color={colors.brandInk}>
          {msg}
        </Text>
      ) : null}
    </View>
  )
}
