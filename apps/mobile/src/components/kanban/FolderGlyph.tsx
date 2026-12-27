import { View } from 'react-native'
import { Icon } from '../../ui/Icon'

type Props = {
  color: string
  plus?: boolean
  size?: number
}

/** Ícone plano de pasta (sem gradiente nem vidro). */
export function FolderGlyph({ color, plus, size = 24 }: Props)
{
  const iconSize = Math.max(18, Math.min(28, Math.round(size * 0.72)))
  return (
    <View style={{ width: iconSize + 4, height: iconSize + 4, alignItems: 'center', justifyContent: 'center' }}>
      <Icon name={plus ? 'add' : 'folder-outline'} size={iconSize} color={color} />
    </View>
  )
}
