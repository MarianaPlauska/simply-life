/**
 * Classe de tela por largura e orientação, em dp.
 * Galaxy Tab S10: cerca de 800 a 920 em retrato, 1280 a 1480 em paisagem.
 */
export type ClasseDeTela = 'compact' | 'tablet' | 'tablet-landscape'

export const LARGURA_TABLET = 600
export const LARGURA_PAISAGEM = 960
/** Abaixo disso a Início fica em uma coluna, mesmo em tablet. */
export const CONTEUDO_DUAS_COLUNAS = 720
/** Lista e detalhe lado a lado só com espaço para os dois respirarem. */
export const CONTEUDO_LISTA_DETALHE = 880

export function classeDeTela(width: number, height: number): ClasseDeTela
{
  if (width < LARGURA_TABLET) return 'compact'
  if (width >= LARGURA_PAISAGEM && width > height) return 'tablet-landscape'
  return 'tablet'
}

export type LayoutDaTela = {
  classe: ClasseDeTela
  /** Colunas da Início: 1 ou 2. */
  colunasInicio: 1 | 2
  /** Tarefas com o detalhe ao lado da lista. */
  listaComDetalhe: boolean
  /** Folha do + centralizada em vez de presa ao rodapé. */
  folhaCentral: boolean
  /** Largura máxima da folha do +. */
  folhaLargura: number
}

/** `conteudo` é a largura útil, já sem a barra lateral. */
export function layoutDaTela(width: number, height: number, conteudo = width): LayoutDaTela
{
  const classe = classeDeTela(width, height)
  const grande = classe !== 'compact'
  return {
    classe,
    colunasInicio: grande && conteudo >= CONTEUDO_DUAS_COLUNAS ? 2 : 1,
    listaComDetalhe: grande && conteudo >= CONTEUDO_LISTA_DETALHE,
    folhaCentral: grande,
    folhaLargura: grande ? 560 : width,
  }
}
