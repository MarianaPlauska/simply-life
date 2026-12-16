import { useMemo } from 'react'
import { View } from 'react-native'
import { cargaDaSemana, resumoPorOrigem, type MobileTask } from '@simply-life/shared'
import { Text } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { NotaDoDia } from '../tarefas/DiaExtras'

/**
 * Coluna da Início em tela grande: a semana, a nota de hoje e o que veio de fora.
 * compacto: tablet em retrato, abaixo do Elo, só semana e nota.
 */
export function LadoDoDia({
  tasks,
  humores,
  hoje,
  compacto,
}: {
  tasks: MobileTask[]
  humores: number[]
  hoje: string
  compacto?: boolean
})
{
  const { colors, space } = useTheme()
  const carga = useMemo(() => cargaDaSemana(tasks, humores, hoje), [tasks, humores, hoje])
  const fora = useMemo(() => resumoPorOrigem(tasks, hoje), [tasks, hoje])
  const abertas = tasks.filter((t) => t.status !== 'done').length

  return (
    <View
      style={
        compacto
          ? { gap: space.lg }
          : { flex: 2, minWidth: 0, gap: space.lg, borderLeftWidth: 1, borderLeftColor: colors.hairline, paddingLeft: space.xl }
      }
    >
      <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
        <Text variant="caption" color={colors.inkMuted}>
          Semana
        </Text>
        <Text variant="body" color={carga.rotulo === 'Pesada' ? colors.attention : colors.ink}>
          {carga.rotulo}
        </Text>
        <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
          {abertas} {abertas === 1 ? 'aberta' : 'abertas'}
        </Text>
      </View>

      <View style={{ gap: 8, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
        <Text variant="caption" color={colors.inkMuted}>
          Nota de hoje
        </Text>
        <NotaDoDia dayIso={hoje} />
      </View>

      {!compacto && fora.length > 0 ? (
        <View style={{ gap: 4, borderTopWidth: 1, borderTopColor: colors.hairline, paddingTop: space.sm }}>
          <Text variant="caption" color={colors.inkMuted}>
            De fora
          </Text>
          {fora.map((o) => (
            <View key={o.source} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, gap: 12 }}>
              <Text variant="body" numberOfLines={2} style={{ flex: 1 }}>
                {o.nome}
              </Text>
              {o.atrasadas > 0 ? (
                <Text variant="caption" color={colors.axel} style={{ fontVariant: ['tabular-nums'] }}>
                  {o.atrasadas} atrasada{o.atrasadas === 1 ? '' : 's'}
                </Text>
              ) : null}
              <Text variant="caption" color={colors.inkMuted} style={{ fontVariant: ['tabular-nums'] }}>
                {o.minutosHoje > 0 ? `${o.minutosHoje} min hoje` : `${o.abertas} aberta${o.abertas === 1 ? '' : 's'}`}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  )
}
