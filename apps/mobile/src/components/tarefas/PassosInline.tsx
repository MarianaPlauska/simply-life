import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import type { MobileTask } from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuthStore } from '../../store/authStore'
import { useDataStore } from '../../store/dataStore'

/** Passos da tarefa sobre divisórias de 1px: marca em 1 toque e Enter cria o próximo. */
export function PassosInline({ task, recuo = 0 }: { task: MobileTask; recuo?: number })
{
  const { colors } = useTheme()
  const isGuest = useAuthStore((s) => s.isGuest)
  const toggleTaskCheck = useDataStore((s) => s.toggleTaskCheck)
  const addChecklistItem = useDataStore((s) => s.addChecklistItem)
  const [novo, setNovo] = useState('')

  const adicionar = () =>
  {
    const texto = novo.trim()
    if (!texto) return
    setNovo('')
    void addChecklistItem(task.id, texto, isGuest)
  }

  return (
    <View style={{ paddingLeft: recuo }}>
      {task.checklist.map((c) => (
        <Pressable
          key={c.id}
          accessibilityRole="checkbox"
          accessibilityState={{ checked: c.feito }}
          accessibilityLabel={c.texto}
          onPress={() => void toggleTaskCheck(task.id, c.id, !c.feito, isGuest)}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            minHeight: 44,
            borderTopWidth: 1,
            borderTopColor: colors.hairline,
          }}
        >
          <View
            style={{
              width: 18,
              height: 18,
              borderRadius: 5,
              borderWidth: 1.5,
              borderColor: c.feito ? colors.done : colors.hairlineStrong,
              backgroundColor: c.feito ? colors.done : 'transparent',
            }}
          />
          <Text
            variant="body"
            numberOfLines={2}
            color={c.feito ? colors.inkMuted : colors.ink}
            style={{ flex: 1, textDecorationLine: c.feito ? 'line-through' : 'none' }}
          >
            {c.texto}
          </Text>
        </Pressable>
      ))}
      <TextInput
        value={novo}
        onChangeText={setNovo}
        onSubmitEditing={adicionar}
        submitBehavior="submit"
        returnKeyType="next"
        placeholder="+ Passo"
        placeholderTextColor={colors.inkFaint}
        accessibilityLabel={`Novo passo em ${task.titulo}`}
        style={{
          minHeight: 44,
          paddingVertical: 10,
          borderTopWidth: 1,
          borderTopColor: colors.hairline,
          color: colors.ink,
          fontSize: 15,
        }}
      />
    </View>
  )
}
