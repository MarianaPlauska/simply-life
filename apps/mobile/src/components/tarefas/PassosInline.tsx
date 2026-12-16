import { useState } from 'react'
import { Pressable, TextInput, View } from 'react-native'
import type { MobileTask } from '@simply-life/shared'
import { Text } from '../../ui'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'
import { useAuthStore } from '../../store/authStore'
import { useDataStore } from '../../store/dataStore'

/** Subtarefas sobre divisórias de 1px: marca em 1 toque, cria pelo + ou pelo Enter, remove pelo x. */
export function PassosInline({ task, recuo = 0 }: { task: MobileTask; recuo?: number })
{
  const { colors } = useTheme()
  const isGuest = useAuthStore((s) => s.isGuest)
  const toggleTaskCheck = useDataStore((s) => s.toggleTaskCheck)
  const addChecklistItem = useDataStore((s) => s.addChecklistItem)
  const removeChecklistItem = useDataStore((s) => s.removeChecklistItem)
  const [novo, setNovo] = useState('')
  const pronto = novo.trim().length > 0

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
        <View
          key={c.id}
          style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, borderTopWidth: 1, borderTopColor: colors.hairline }}
        >
          <Pressable
            accessibilityRole="checkbox"
            accessibilityState={{ checked: c.feito }}
            accessibilityLabel={c.texto}
            onPress={() => void toggleTaskCheck(task.id, c.id, !c.feito, isGuest)}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 44 }}
          >
            <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
              <View
                style={{
                  width: 20,
                  height: 20,
                  borderRadius: 10,
                  borderWidth: 1.5,
                  borderColor: c.feito ? colors.done : colors.hairlineStrong,
                  backgroundColor: c.feito ? colors.done : 'transparent',
                }}
              />
            </View>
            <Text
              variant="body"
              numberOfLines={2}
              color={c.feito ? colors.inkMuted : colors.ink}
              style={{ flex: 1, textDecorationLine: c.feito ? 'line-through' : 'none' }}
            >
              {c.texto}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Remover ${c.texto}`}
            onPress={() => void removeChecklistItem(task.id, c.id, isGuest)}
            style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}
          >
            <Icon name="close" size={16} color={colors.inkFaint} />
          </Pressable>
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, borderTopWidth: 1, borderTopColor: colors.hairline }}>
        <TextInput
          value={novo}
          onChangeText={setNovo}
          onSubmitEditing={adicionar}
          submitBehavior="submit"
          // web (react-native-web 0.19) só entende blurOnSubmit
          blurOnSubmit={false}
          returnKeyType="done"
          placeholder="Adicionar subtarefa"
          placeholderTextColor={colors.inkFaint}
          accessibilityLabel={`Nova subtarefa em ${task.titulo}`}
          style={{ flex: 1, minHeight: 44, paddingVertical: 10, color: colors.ink, fontSize: 15 }}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Adicionar subtarefa"
          accessibilityState={{ disabled: !pronto }}
          disabled={!pronto}
          onPress={adicionar}
          style={({ pressed }) => ({ width: 44, height: 44, alignItems: 'center', justifyContent: 'center', opacity: pressed ? 0.5 : 1 })}
        >
          <Icon name="add" size={22} color={pronto ? colors.axel : colors.inkFaint} />
        </Pressable>
      </View>
    </View>
  )
}
