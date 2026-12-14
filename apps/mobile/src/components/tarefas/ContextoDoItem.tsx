import { Image, Linking, Pressable } from 'react-native'
import { metaDaTarefa } from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'

function host(url: string): string
{
  return url.replace(/^https?:\/\//i, '').replace(/^www\./i, '').split('/')[0] ?? url
}

/** Link ou imagem guardados na tarefa. Nada aparece se não houver. */
export function ContextoDoItem({ anotacao }: { anotacao: string })
{
  const { colors } = useTheme()
  const meta = metaDaTarefa(anotacao)
  if (!meta.link) return null
  const abrir = () => void Linking.openURL(meta.link as string).catch(() => undefined)

  if (meta.image)
  {
    return (
      <Pressable accessibilityRole="imagebutton" accessibilityLabel="Abrir imagem" onPress={abrir}>
        <Image
          source={{ uri: meta.link }}
          resizeMode="cover"
          style={{ width: '100%', height: 180, borderRadius: 12, backgroundColor: colors.fill }}
        />
      </Pressable>
    )
  }

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Abrir ${host(meta.link)}`}
      onPress={abrir}
      style={{ minHeight: 44, justifyContent: 'center' }}
    >
      <Text variant="body" color={colors.brandInk} numberOfLines={1}>
        {host(meta.link)}
      </Text>
    </Pressable>
  )
}
