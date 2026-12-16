/**
 * Classe de tela por largura e orientação, em dp.
 * Galaxy Tab S10 é 16:10: cerca de 1056×660 a 1152×720 (2112×1320 e 2304×1440 a 2x)
 * e 1408×880 em densidade menor. Retrato inverte. A partir de 768 entra a barra lateral.
 * Tudo sai de width e height: girar o aparelho recalcula na hora (useWindowDimensions).
 */
export type ClasseDeTela = 'compact' | 'tablet' | 'tablet-landscape'

export const LARGURA_TABLET = 600
export const LARGURA_PAISAGEM = 960
/** Lista e detalhe lado a lado, e duas colunas na Início. 800 cabe no Tab S10 16:10 com a barra aberta. */
export const CONTEUDO_LISTA_DETALHE = 800
/** Coluna única de tablet em retrato: 680 a 720, centralizada. */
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
  /** Colunas da Início, Carteira e Saúde: 2 só em paisagem com largura útil >= 800. */
  colunasInicio: 1 | 2
  /** Tarefas com o detalhe ao lado da lista. */
  listaComDetalhe: boolean
  /** Folha do + centralizada em vez de presa ao rodapé. */
  folhaCentral: boolean
  /** Largura máxima da folha do +. */
  folhaLargura: number
  /** Largura máxima do conteúdo da Início. */
  larguraConteudo: number
}

/** `conteudo` é a largura útil, já sem a barra lateral. */
export function layoutDaTela(width: number, height: number, conteudo = width): LayoutDaTela
{
  const classe = classeDeTela(width, height)
  const grande = classe !== 'compact'
  const duas = grande && width > height && conteudo >= CONTEUDO_LISTA_DETALHE
  return {
    classe,
    colunasInicio: duas ? 2 : 1,
    listaComDetalhe: grande && conteudo >= CONTEUDO_LISTA_DETALHE,
    folhaCentral: grande,
    folhaLargura: grande ? 560 : width,
    larguraConteudo: duas ? COLUNA_DUAS : grande ? COLUNA_TABLET_RETRATO : COLUNA_CELULAR,
  }
}
