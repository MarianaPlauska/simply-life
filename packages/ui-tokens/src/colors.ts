export const AXEL_PREMIUM_VERSION = '2026.12-petroleo-coral'

/**
 * Identidade petróleo e coral (60 / 30 / 10).
 * Coral só em ação primária, dia ou aba ativos e atraso.
 * Contrato completo: DESIGN.md na raiz.
 */
export const BRAND = {
  /** Petróleo de preenchimento calmo (chip ativo no escuro usa um tom acima) */
  petroleo: '#114B54',
  menta: '#5EC2CE',
  coral: '#E86A4A',
  /** Coral do modo claro, com texto branco em AA */
  coralText: '#C44528',
  carvao: '#081214',
  creme: '#EFF5F6',
} as const

/**
 * Paleta categórica (gráficos, hábitos, pilares de vida).
 * Derivada da identidade, sem o coral de ação nem o rosa de erro.
 * Cada cor tem 3:1 ou mais sobre o `canvas` do seu modo e a ordem evita
 * pares vizinhos confundíveis em protanopia/deuteranopia/tritanopia
 * (menor ΔE simulado entre quaisquer duas cores ≈ 13).
 * Guarde a chave (`ChartSeries`) ou o índice, nunca o hex: a cor final
 * depende do modo e é resolvida na renderização.
 */
export const CHART_SERIES = ['teal', 'amber', 'blue', 'clay', 'violet', 'green', 'plum', 'slate'] as const
export type ChartSeries = (typeof CHART_SERIES)[number]
export type ChartPalette = readonly string[]

/** Claro, contraste sobre #F4F2EE: 3,3 · 4,4 · 5,0 · 4,4 · 5,0 · 3,3 · 7,4 · 4,3 */
export const CHART_LIGHT: ChartPalette = [
  '#389387',
  '#96680F',
  '#4568A4',
  '#A95D37',
  '#7355BE',
  '#589354',
  '#832E65',
  '#5E748B',
]

/** Escuro, contraste sobre #151A1A: 7,3 · 9,0 · 8,2 · 6,7 · 6,9 · 10,8 · 6,5 · 10,1 */
export const CHART_DARK: ChartPalette = [
  '#63B5A3',
  '#DFB35C',
  '#90B2EC',
  '#D39069',
  '#B48FF9',
  '#9FDA90',
  '#C889BD',
  '#B7C6D2',
]

/** Resolve chave ou índice (qualquer inteiro, faz módulo) para a cor da paleta. */
export function chartColor(palette: ChartPalette, key: ChartSeries | number): string
{
  const n = palette.length
  const idx = typeof key === 'number' ? key : CHART_SERIES.indexOf(key)
  return palette[((Math.trunc(idx) % n) + n) % n]
}

export type ColorTokens = {
  canvas: string
  chrome: string
  surface: string
  elevated: string
  /** Preenchimento de elementos DENTRO de um cartão (botão secundário, chip, trilho, círculo) */
  fill: string
  ink: string
  inkMuted: string
  inkFaint: string
  hairline: string
  hairlineStrong: string
  /** Contorno sutil de cartões (rim), visível no escuro sem sombra pesada */
  cardRim: string
  /** Petróleo: barra de abas, avatar, cartões de destaque (os 30%) */
  brand: string
  /** Texto e ícones sobre `brand` */
  brandInk: string
  /** Texto forte (títulos, nomes) sobre `brand`: creme */
  onBrand: string
  /** Petróleo profundo: fim de gradiente em superfícies de marca */
  brandDeep: string
  /** Fundo de destaque suave (cartão em evidência, chip) */
  brandMuted: string
  /** Coral para texto, ícone e borda */
  axel: string
  /** Coral para preenchimento (botão, aba ativa, FAB); texto por cima usa `axelOnFill` */
  axelFill: string
  axelHover: string
  axelMuted: string
  axelOnFill: string
  health: string
  healthMuted: string
  finance: string
  financeMuted: string
  tasks: string
  tasksMuted: string
  danger: string
  attention: string
  /** Fundo suave de erro/atraso (chip, tile) */
  dangerMuted: string
  /** Fundo suave de alerta (prioridade média, aviso) */
  attentionMuted: string
  done: string
  overlay: string
  /** Ícone sobre um preenchimento de cor de módulo (quadradinho de lista) */
  glyphInk: string
  /** Barra de abas / sidebar: fundo */
  navBg: string
  /** Contorno fino da barra (claro); transparente no escuro */
  navBorder: string
  /** Ícone e rótulo inativos na barra */
  navInk: string
  /** Pílula da aba ativa */
  navActiveBg: string
  /** Ícone e rótulo da aba ativa */
  navActiveInk: string
  /** Pontinho sob a aba ativa (detalhe coral, não bloco) */
  navActiveDot: string
  /**
   * Fechar e dispensar: ameixa da paleta (plum). Complementar do petróleo
   * (petróleo = escolher, ameixa = sair disso); não é coral (ação) nem rosa (apagar).
   */
  dismiss: string
  dismissMuted: string
  /** Cartão de destaque (progresso de hoje, painel de saúde, busca) */
  featureBg: string
  featureInk: string
  /** Texto secundário no cartão de destaque (4,5:1 ou mais) */
  featureMuted: string
  /** Trilho de anel/barra de progresso no cartão de destaque */
  featureTrack: string
  /** Faixa de marca (cabeçalho de calendário, hero de ajustes, avatar) */
  heroBg: string
  /** Fim do gradiente da faixa de marca */
  heroBgDeep: string
  heroInk: string
  heroMuted: string
}

export const COLOR_DARK: ColorTokens = {
  /** Elevação tonal: fundo, barra, cartão, folha, controle. */
  canvas: '#081214',
  chrome: '#0D1B1E',
  surface: '#122428',
  elevated: '#172D32',
  fill: '#1E383E',
  ink: '#EFF5F6',
  inkMuted: '#A3B7BC',
  inkFaint: '#7F979D',
  hairline: '#1E353B',
  hairlineStrong: '#5B7A82',
  cardRim: '#1E353B',
  brand: '#1B5E68',
  brandInk: '#5EC2CE',
  onBrand: '#EFF5F6',
  brandDeep: '#0D1B1E',
  brandMuted: '#1E383E',
  /** Coral de texto sobre superfície escura */
  axel: '#F38D72',
  axelFill: '#E86A4A',
  axelHover: '#C45A32',
  axelMuted: '#3A2A28',
  /** Tinta petróleo no botão coral. Branco puro no coral fica abaixo de 4,5:1. */
  axelOnFill: '#081214',
  health: '#62BD91',
  healthMuted: '#1A3330',
  finance: '#DFA953',
  financeMuted: '#3A3224',
  tasks: '#5EC2CE',
  tasksMuted: '#1A3338',
  danger: '#F06B6B',
  attention: '#DFA953',
  dangerMuted: '#3A2428',
  attentionMuted: '#3A3224',
  done: '#62BD91',
  overlay: 'rgba(6, 10, 10, 0.66)',
  glyphInk: '#141B1C',
  /** Barra de abas no tom do fundo, separada por um fio (como no claro) */
  navBg: '#0D1B1E',
  navBorder: '#1E353B',
  navInk: '#A3B7BC',
  navActiveBg: 'transparent',
  navActiveInk: '#F38D72',
  navActiveDot: '#E86A4A',
  dismiss: '#C889BD',
  dismissMuted: 'rgba(200, 137, 189, 0.16)',
  featureBg: '#1C2627',
  featureInk: BRAND.creme,
  featureMuted: '#AEB8B6',
  featureTrack: 'rgba(238, 242, 240, 0.14)',
  /** Faixa de marca: petróleo bem apagado, só um toque da cor do logo */
  heroBg: '#1B2A2C',
  heroBgDeep: '#162224',
  heroInk: '#EEF2F0',
  /** 7,3:1 no heroBg */
  heroMuted: '#AEB8B6',
}

export const COLOR_LIGHT: ColorTokens = {
  canvas: '#F5F7F7',
  chrome: '#FFFFFF',
  surface: '#FFFFFF',
  elevated: '#FFFFFF',
  fill: '#E8EFEF',
  ink: '#0B252A',
  inkMuted: '#425E64',
  inkFaint: '#6A848A',
  hairline: '#D7E2E4',
  hairlineStrong: '#6A848A',
  cardRim: '#D7E2E4',
  brand: '#114B54',
  brandInk: '#114B54',
  onBrand: '#FFFFFF',
  brandDeep: '#0B252A',
  brandMuted: '#E8EFEF',
  axel: '#C44528',
  axelFill: '#C44528',
  axelHover: '#8E3E1F',
  axelMuted: '#F3E4DE',
  /** Texto branco no coral terracota passa AA. */
  axelOnFill: '#FFFFFF',
  health: '#2B7454',
  healthMuted: 'rgba(43, 116, 84, 0.12)',
  finance: '#7F6134',
  financeMuted: 'rgba(127, 97, 52, 0.12)',
  tasks: '#44617D',
  tasksMuted: 'rgba(68, 97, 125, 0.12)',
  danger: '#B3304A',
  attention: '#8A5E0E',
  dangerMuted: 'rgba(179, 48, 74, 0.10)',
  attentionMuted: 'rgba(138, 94, 14, 0.12)',
  done: '#2B7454',
  overlay: 'rgba(31, 42, 42, 0.40)',
  glyphInk: '#FFFFFF',
  /** Claro: barra branca com contorno fino, nada de bloco petróleo */
  navBg: '#FFFFFF',
  navBorder: '#D7E2E4',
  navInk: '#425E64',
  navActiveBg: 'transparent',
  navActiveInk: '#C44528',
  navActiveDot: '#C44528',
  dismiss: '#832E65',
  dismissMuted: 'rgba(131, 46, 101, 0.10)',
  featureBg: '#FFFFFF',
  /** 10,2:1 */
  featureInk: BRAND.petroleo,
  /** 5,8:1 */
  featureMuted: '#4A5E5B',
  featureTrack: 'rgba(31, 58, 61, 0.14)',
  heroBg: '#DCE8E4',
  heroBgDeep: '#CFDFDA',
  /** 8,8:1 no heroBgDeep */
  heroInk: BRAND.petroleo,
  /** 5,3:1 no heroBgDeep */
  heroMuted: '#405B57',
}

export type ThemeMode = 'light' | 'dark'

export function colorsFor(mode: ThemeMode): ColorTokens
{
  return mode === 'light' ? COLOR_LIGHT : COLOR_DARK
}

/** Paleta categórica do modo (exposta como `chart` em `useTheme()`) */
export function chartFor(mode: ThemeMode): ChartPalette
{
  return mode === 'light' ? CHART_LIGHT : CHART_DARK
}

export const MOOD_COLORS: Record<number, string> = {
  1: '#EC5B73',
  2: '#E8B04B',
  3: '#9FB0AC',
  4: '#6CC79B',
  5: '#2B7454',
}

export const MOOD_LABELS: Record<number, string> = {
  1: 'Péssimo',
  2: 'Ruim',
  3: 'Neutro',
  4: 'Bom',
  5: 'Ótimo',
}
