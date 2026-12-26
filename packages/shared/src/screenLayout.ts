/**
 * Classe de tela por largura e orientação, em dp.
 * Galaxy Tab S10 é 16:10: cerca de 1056×660 a 1152×720 (2112×1320 e 2304×1440 a 2x)
 * e 1408×880 em densidade menor. Retrato inverte (660×1056, 720×1152, 800×1280, 880×1408).
 * A partir de 768 entra a barra lateral.
 * Tudo sai de width e height: girar o aparelho recalcula na hora (useWindowDimensions).
 */
export type ClasseDeTela = 'compact' | 'tablet' | 'tablet-landscape'
export type OrientacaoTela = 'portrait' | 'landscape'

export const LARGURA_TABLET = 600
export const LARGURA_PAISAGEM = 960
/** Lista e detalhe lado a lado, e duas colunas na Início. 800 cabe no Tab S10 16:10 com a barra aberta. */
export const CONTEUDO_LISTA_DETALHE = 800
/** Coluna única de tablet em retrato: 720 centralizada para leitura confortável sem esticar. */
export const COLUNA_TABLET_RETRATO = 720
/** Duas colunas lado a lado: teto para não esticar a leitura. */
export const COLUNA_DUAS = 1040
/** Celular. */
export const COLUNA_CELULAR = 560

export function classeDeTela(width: number, height: number): ClasseDeTela
{
  if (width < LARGURA_TABLET) return 'compact'
  if (width >= LARGURA_PAISAGEM && width > height) return 'tablet-landscape'
  return 'tablet'
}

export type LayoutDaTela = {
  classe: ClasseDeTela
  /** Orientação atual do aparelho/janela. */
  orientacao: OrientacaoTela
  /** Tablet usado em pé (retrato): coluna única generosa, aproveitando a altura vertical. */
  tabletRetrato: boolean
  /** Colunas da Início, Carteira e Saúde: 2 só em paisagem com largura útil >= 800. */
  colunasInicio: 1 | 2
  /** Tarefas com o detalhe ao lado da lista. */
  listaComDetalhe: boolean
  /** Folha do + centralizada em vez de presa ao rodapé. */
  folhaCentral: boolean
  /** Largura máxima da folha do + e de modais. */
  folhaLargura: number
  /** Largura máxima do conteúdo de leitura (Início, Saúde, Carteira, Diário). */
  larguraConteudo: number
  /** Padding horizontal proporcional à largura e orientação. */
  paddingHorizontal: number
}

/** `conteudo` é a largura útil, já sem a barra lateral. */
export function layoutDaTela(width: number, height: number, conteudo = width): LayoutDaTela
{
  const classe = classeDeTela(width, height)
  const orientacao: OrientacaoTela = height >= width ? 'portrait' : 'landscape'
  const grande = classe !== 'compact'
  const tabletRetrato = classe === 'tablet' && orientacao === 'portrait'
  const duas = grande && width > height && conteudo >= CONTEUDO_LISTA_DETALHE
  const folhaLargura = grande ? Math.min(560, Math.max(320, width - 48)) : width
  const paddingHorizontal = !grande
    ? (width < 360 ? 16 : 20)
    : tabletRetrato
      ? 24
      : width >= 1280
        ? 32
        : 28

  return {
    classe,
    orientacao,
    tabletRetrato,
    colunasInicio: duas ? 2 : 1,
    listaComDetalhe: grande && width > height && conteudo >= CONTEUDO_LISTA_DETALHE,
    folhaCentral: grande,
    folhaLargura,
    larguraConteudo: duas ? COLUNA_DUAS : grande ? COLUNA_TABLET_RETRATO : COLUNA_CELULAR,
    paddingHorizontal,
  }
}
