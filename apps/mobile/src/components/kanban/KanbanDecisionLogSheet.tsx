import { Pressable, ScrollView, View } from 'react-native'
import { Modal } from '../../ui/Modal'
import { describeDayPt, groupDecisionsByKind, type AxelDecisionEvent } from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'

type Props = {
  visible: boolean
  events: AxelDecisionEvent[]
  onClose: () => void
}

export function KanbanDecisionLogSheet({ visible, events, onClose }: Props)
{
  const { colors, space } = useTheme()
  const groups = groupDecisionsByKind(events)

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable
        onPress={onClose}
        style={{
          flex: 1,
          backgroundColor: colors.overlay,
          justifyContent: 'flex-end',
        }}
      >
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            backgroundColor: colors.canvas,
            borderTopWidth: 1,
            borderTopColor: colors.hairline,
            padding: space.lg,
            gap: space.md,
            maxHeight: 520,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="section">Histórico de alterações</Text>
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={{ minHeight: 40, justifyContent: 'center', paddingLeft: 12 }}
            >
              <Text variant="label" color={colors.brandInk}>
                Fechar
              </Text>
            </Pressable>
          </View>

          <ScrollView style={{ flexGrow: 0, maxHeight: 400 }} contentContainerStyle={{ gap: space.md }}>
            {groups.length === 0 ? (
              <Text variant="body" color={colors.inkMuted}>
                Nenhuma alteração automática de data registrada nos últimos 30 dias.
              </Text>
            ) : (
              groups.map((g, idx) => (
                <View
                  key={g.kind}
                  style={{
                    gap: 6,
                    paddingTop: idx > 0 ? space.sm : 0,
                    borderTopWidth: idx > 0 ? 1 : 0,
                    borderTopColor: colors.hairline,
                  }}
                >
                  <Text variant="bodyStrong">{g.label}</Text>
                  {g.items.slice(0, 4).map((ev) => (
                    <Text key={ev.id} variant="caption" muted style={ev.undone_at ? { opacity: 0.55 } : undefined}>
                      {ev.from_date !== undefined && (ev.from_date || ev.to_date)
                        ? `${describeDayPt(ev.from_date ?? null)} → ${describeDayPt(ev.to_date ?? null)} · `
                        : ''}
                      {ev.rationale ?? ev.kind}
                      {ev.undone_at ? ' (desfeita)' : ''}
                    </Text>
                  ))}
                </View>
              ))
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  )
}
