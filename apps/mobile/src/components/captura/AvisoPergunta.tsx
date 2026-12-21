import { View } from 'react-native'
import { rotuloAviso, type AvisoOpcaoId, type AvisoSugestao } from '@simply-life/shared'
import { Text } from '../../ui'
import { Opcao } from '../../ui/Opcao'
import { Icon } from '../../ui/Icon'
import { useTheme } from '../../theme/ThemeProvider'

/**
 * O SunFy pergunta se deve lembrar antes do compromisso ("Médico é sex, 8 jan. Quer que eu te lembre?").
 * As recomendadas já vêm marcadas; tocar liga ou desliga cada aviso, e "Não" limpa todos.
 */
export function AvisoPergunta({
  sugestao,
  escolhidas,
  onChange,
  compacta = false,
}: {
  sugestao: AvisoSugestao
  escolhidas: AvisoOpcaoId[]
  onChange: (ids: AvisoOpcaoId[]) => void
  /** dentro de uma linha do Dump: sem o motivo, para a lista não crescer demais */
  compacta?: boolean
})
{
  const { colors } = useTheme()
  const alternar = (id: AvisoOpcaoId) =>
    onChange(escolhidas.includes(id) ? escolhidas.filter((x) => x !== id) : [...escolhidas, id])
  const marcadas = sugestao.opcoes.filter((o) => escolhidas.includes(o.id))
  const resumo = marcadas.length === 0
    ? 'Sem aviso antes.'
    : `Aviso ${marcadas.map((o) => rotuloAviso(o.at)).join(' e ')}.`

  return (
    <View style={{ gap: 2, paddingLeft: compacta ? 0 : 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Icon name="notifications-outline" size={14} color={colors.inkMuted} />
        <Text variant="micro" color={colors.inkMuted} style={{ flex: 1 }}>
          {sugestao.pergunta}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: 12 }}>
        {sugestao.opcoes.map((o) => (
          <Opcao
            key={o.id}
            label={o.rotulo}
            ativo={escolhidas.includes(o.id)}
            onPress={() => alternar(o.id)}
            accessibilityLabel={`Avisar ${rotuloAviso(o.at)}`}
          />
        ))}
        <Opcao label="Não" ativo={escolhidas.length === 0} onPress={() => onChange([])} accessibilityLabel="Não avisar antes" />
      </View>
      <Text variant="micro" color={colors.inkFaint} style={{ fontVariant: ['tabular-nums'] }}>
        {compacta || marcadas.length === 0 ? resumo : `${resumo} ${sugestao.motivo}`}
      </Text>
    </View>
  )
}
