import { useState } from 'react'
import { View, type ViewStyle } from 'react-native'
import Svg, { Circle } from 'react-native-svg'
import { BRAND, COLOR_LIGHT } from '@simply-life/ui-tokens'
import { Text } from '../../ui'
import { Icon } from '../../ui/Icon'
import { AxelSun } from '../AxelSun'

const C = COLOR_LIGHT
const NUM = { fontVariant: ['tabular-nums' as const] }

/** tamanho da composição antes da escala: lado a lado (computador) ou empilhada (tablet em pé) */
const LADO = { w: 400, h: 440 }
const ALTA = { w: 320, h: 620 }

function MiniRing({ pct, size = 36 }: { pct: number; size?: number })
{
  const r = (size - 6) / 2
  const len = 2 * Math.PI * r
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={C.hairline} strokeWidth={4} fill="none" />
      <Circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        stroke={BRAND.coralText}
        strokeWidth={4}
        fill="none"
        strokeLinecap="round"
        strokeDasharray={`${len * pct} ${len}`}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </Svg>
  )
}

const floating: ViewStyle = {
  position: 'absolute',
  backgroundColor: C.elevated,
  borderRadius: 16,
  padding: 12,
  shadowColor: '#000',
  shadowOpacity: 0.16,
  shadowRadius: 18,
  shadowOffset: { width: 0, height: 8 },
  elevation: 6,
}

function Tarefa({ titulo, hora, feita }: { titulo: string; hora?: string; feita?: boolean })
{
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: C.hairline }}>
      <Icon name={feita ? 'checkmark-circle' : 'ellipse-outline'} size={15} color={feita ? C.done : C.hairlineStrong} />
      <Text style={{ flex: 1, color: feita ? C.inkFaint : C.ink, fontSize: 11, lineHeight: 14, textDecorationLine: feita ? 'line-through' : 'none' }} numberOfLines={1}>
        {titulo}
      </Text>
      {hora ? <Text style={[{ color: C.inkMuted, fontSize: 10, lineHeight: 13 }, NUM]}>{hora}</Text> : null}
    </View>
  )
}

function Celular({ top }: { top: number })
{
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        top,
        width: 212,
        height: 400,
        borderRadius: 34,
        padding: 7,
        backgroundColor: BRAND.carvao,
        shadowColor: '#000',
        shadowOpacity: 0.22,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 10 },
      }}
    >
      <View style={{ flex: 1, borderRadius: 28, backgroundColor: C.canvas, overflow: 'hidden', padding: 14, gap: 8 }}>
        <View style={{ alignSelf: 'center', width: 54, height: 14, borderRadius: 999, backgroundColor: BRAND.carvao, marginBottom: 2 }} />
        <Text style={{ color: C.inkMuted, fontSize: 9, lineHeight: 12 }}>terça, 22 de dezembro</Text>
        <Text variant="hero" style={{ color: C.ink, fontSize: 20, lineHeight: 24, letterSpacing: -0.4 }}>Bom dia, Ana</Text>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <AxelSun size={24} mood="care" />
          <Text style={{ flex: 1, color: C.inkMuted, fontSize: 10, lineHeight: 13 }}>Dia cheio. Uma de cada vez.</Text>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
          <View>
            <Text style={{ color: C.ink, fontSize: 12, lineHeight: 15, fontWeight: '600' }}>Hoje</Text>
            <Text style={[{ color: C.inkMuted, fontSize: 9, lineHeight: 12 }, NUM]}>2 de 5 feitas</Text>
          </View>
          <MiniRing pct={0.4} />
        </View>

        <View>
          <Tarefa titulo="Academia" hora="07:00" feita />
          <Tarefa titulo="Responder a Júlia" feita />
          <Tarefa titulo="Dentista" hora="14:00" />
          <Tarefa titulo="Pagar a luz" />
          <Tarefa titulo="Mercado" hora="18:30" />
        </View>

        <View style={{ flexDirection: 'row', gap: 4, marginTop: 4 }}>
          {[1, 1, 1, 0, 0, 0].map((cheia, i) => (
            <Icon key={i} name={cheia ? 'water' : 'water-outline'} size={14} color={cheia ? C.brandInk : C.hairlineStrong} />
          ))}
        </View>
      </View>
    </View>
  )
}

function Notificacao({ top }: { top: number })
{
  return (
    <View style={[floating, { right: 0, top, width: 224 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 6 }}>
        <View style={{ width: 16, height: 16, borderRadius: 4, backgroundColor: BRAND.petroleo, alignItems: 'center', justifyContent: 'center' }}>
          <Icon name="sunny" size={10} color={BRAND.creme} />
        </View>
        <Text style={{ color: C.inkMuted, fontSize: 9, lineHeight: 12 }}>SunFy · agora</Text>
      </View>
      <Text style={{ color: C.ink, fontSize: 12, lineHeight: 15, fontWeight: '600' }}>Hora de tomar Losartana</Text>
      <Text style={{ color: C.inkMuted, fontSize: 10, lineHeight: 14, marginTop: 2 }}>
        Dose das 08:00. Quando tomar, toque em Feito e fica registrado.
      </Text>
      <View style={{ flexDirection: 'row', gap: 18, marginTop: 8 }}>
        <Text style={{ color: C.brandInk, fontSize: 10, lineHeight: 13, fontWeight: '600' }}>Feito</Text>
        <Text style={{ color: C.brandInk, fontSize: 10, lineHeight: 13, fontWeight: '600' }}>Adiar 30 min</Text>
      </View>
    </View>
  )
}

const CATEGORIAS = [
  { nome: 'Mercado', valor: 'R$ 412', pct: 0.42, cor: C.brand },
  { nome: 'Casa', valor: 'R$ 380', pct: 0.36, cor: C.brandMuted },
  { nome: 'Lazer', valor: 'R$ 148', pct: 0.22, cor: C.hairlineStrong },
]

function Carteira()
{
  return (
    <View style={[floating, { right: 0, bottom: 0, width: 208 }]}>
      <Text style={{ color: C.inkMuted, fontSize: 9, lineHeight: 12 }}>Dezembro</Text>
      <Text style={[{ color: C.ink, fontSize: 18, lineHeight: 22, fontWeight: '600', letterSpacing: -0.3 }, NUM]}>R$ 940,00</Text>
      <Text style={[{ color: C.inkMuted, fontSize: 9, lineHeight: 12 }, NUM]}>de R$ 1.500 no mês</Text>
      <View style={{ flexDirection: 'row', height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 8, gap: 2 }}>
        {CATEGORIAS.map((c) => <View key={c.nome} style={{ flex: c.pct, backgroundColor: c.cor }} />)}
      </View>
      <View style={{ marginTop: 6 }}>
        {CATEGORIAS.slice(0, 2).map((c) => (
          <View key={c.nome} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 2 }}>
            <Text style={{ color: C.ink, fontSize: 10, lineHeight: 13 }}>{c.nome}</Text>
            <Text style={[{ color: C.inkMuted, fontSize: 10, lineHeight: 13 }, NUM]}>{c.valor}</Text>
          </View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 6, paddingTop: 6, borderTopWidth: 1, borderTopColor: C.hairline }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.attention }} />
        <Text style={{ flex: 1, color: C.ink, fontSize: 10, lineHeight: 13 }}>Luz vence amanhã</Text>
        <Text style={[{ color: C.inkMuted, fontSize: 10, lineHeight: 13 }, NUM]}>R$ 120</Text>
      </View>
    </View>
  )
}

type Props = {
  /** teto da escala; a largura disponível decide o resto */
  maxScale?: number
  /** tablet em pé: o aviso em cima, o celular no meio e a Carteira embaixo */
  alta?: boolean
}

/**
 * Prévia do produto no painel da marca, desenhada com os tokens do app (nada de imagem com texto):
 * o Hoje no celular, um aviso de remédio e a Carteira do mês.
 */
export function LoginProductPreview({ maxScale = 1, alta = false }: Props)
{
  const [largura, setLargura] = useState(0)
  const { w: W, h: H } = alta ? ALTA : LADO
  const scale = largura ? Math.min(maxScale, largura / W) : 0

  return (
    <View
      onLayout={(e) => setLargura(e.nativeEvent.layout.width)}
      style={{ width: '100%', height: H * (scale || maxScale) }}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {scale ? (
        <View style={{ width: W, height: H, transform: [{ scale }], transformOrigin: 'left top' }}>
          <Celular top={alta ? 96 : 24} />
          <Notificacao top={0} />
          <Carteira />
        </View>
      ) : null}
    </View>
  )
}
