import { View, Pressable } from 'react-native'
import { Icon } from '../../ui/Icon'
import { daysUntilDue, formatCountdown, type ScopeSnapshot } from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { MetricTrack } from '../metrics/MetricTrack'

type Props = {
  scope: ScopeSnapshot
  onPress: () => void
  onToggle?: () => void
}

function formatDue(iso: string | null): string
{
  if (!iso) return 'Sem prazo'
  const [y, m, d] = iso.split('-')
  return `${d}/${m}/${y}`
}

/** Linha plana de pasta com progresso (sem cartão elevado 14px). */
export function KanbanFolderCard({ scope, onPress, onToggle }: Props)
{
  const { colors } = useTheme()
  const complete = scope.total > 0 && scope.open === 0
  const days = daysUntilDue(scope.latestDue)

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        paddingVertical: 12,
        gap: 10,
        borderTopWidth: 1,
        borderTopColor: colors.hairline,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Pressable
          accessibilityRole="checkbox"
          accessibilityState={{ checked: complete }}
          accessibilityLabel={complete ? 'Pasta concluída' : 'Pasta em andamento'}
          onPress={onToggle ?? onPress}
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            borderWidth: complete ? 0 : 1.5,
            borderColor: colors.hairlineStrong,
            backgroundColor: complete ? colors.done : 'transparent',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          {complete ? <Icon name="checkmark" size={13} color={colors.axelOnFill} /> : null}
        </Pressable>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <Text variant="bodyStrong" numberOfLines={1}>
            {scope.name}
          </Text>
          <Text variant="micro" muted style={{ fontVariant: ['tabular-nums'] }}>
            {scope.kind === 'life' ? 'Pilar' : scope.kind === 'loose' ? 'Soltas' : 'Pasta'}
            {' · '}
            {scope.open} aberta{scope.open === 1 ? '' : 's'}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 2 }}>
          <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
            {formatDue(scope.latestDue)}
          </Text>
          <Text variant="micro" color={days != null && days < 0 ? colors.danger : colors.inkMuted}>
            {formatCountdown(days)}
          </Text>
        </View>
      </View>
      <MetricTrack
        pct={scope.pct}
        currentLabel={`${scope.done}`}
        targetLabel={`${scope.total} (${scope.pct}%)`}
        fill={scope.color}
      />
    </Pressable>
  )
}
