import { Pressable, View } from 'react-native'
import { MAIS_MINUTOS_FOCO } from '@simply-life/shared'
import { CloseButton, Text } from '../../ui'
import { Icon, type IconName } from '../../ui/Icon'
import { Modal } from '../../ui/Modal'
import { useTheme } from '../../theme/ThemeProvider'

type Props = {
  visible: boolean
  titulo: string
  acabou: boolean
  podeConcluir: boolean
  onConcluir: () => void
  onAdiar: () => void
  onMais: () => void
  onClose: () => void
}

function Linha({ icone, label, cor, onPress }: { icone: IconName; label: string; cor: string; onPress: () => void })
{
  const { colors } = useTheme()
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        minHeight: 48,
        borderTopWidth: 1,
        borderTopColor: colors.hairline,
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Icon name={icone} size={20} color={cor} weight="regular" />
      <Text variant="label" color={cor} style={{ fontVariant: ['tabular-nums'] }}>
        {label}
      </Text>
    </Pressable>
  )
}

/** Fim do foco: concluir, adiar ou mais 10 min. */
export function FocoFimSheet({ visible, titulo, acabou, podeConcluir, onConcluir, onAdiar, onMais, onClose }: Props)
{
  const { colors, space } = useTheme()
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: 'flex-end', backgroundColor: colors.overlay }}>
        <Pressable
          accessibilityLabel="Fechar"
          onPress={onClose}
          style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0 }}
        />
        <View
          style={{
            width: '100%',
            maxWidth: 560,
            alignSelf: 'center',
            backgroundColor: colors.elevated,
            borderTopLeftRadius: 28,
            borderTopRightRadius: 28,
            padding: space.lg,
            paddingBottom: space.xl,
            gap: space.md,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: space.md }}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text variant="section">{acabou ? 'Tempo acabou' : 'Encerrar foco'}</Text>
              <Text variant="caption" color={colors.inkMuted} numberOfLines={2}>{titulo}</Text>
            </View>
            <CloseButton onPress={onClose} label="Fechar" />
          </View>
          <View>
            {podeConcluir ? <Linha icone="checkmark" label="Concluí" cor={colors.ink} onPress={onConcluir} /> : null}
            <Linha icone="arrow-redo-outline" label="Adiar" cor={colors.ink} onPress={onAdiar} />
            <Linha icone="time-outline" label={`Mais ${MAIS_MINUTOS_FOCO} min`} cor={colors.brandInk} onPress={onMais} />
          </View>
        </View>
      </View>
    </Modal>
  )
}
