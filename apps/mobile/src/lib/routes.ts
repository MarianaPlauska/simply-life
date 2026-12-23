import type { Href } from 'expo-router'

/** Rotas do app num lugar só: telas e links não repetem caminho escrito à mão. */
export const ROUTES = {
  home: '/(tabs)',
  kanban: '/(tabs)/kanban',
  kanbanEsperas: '/(tabs)/kanban?relatorio=esperas',
  mundo: '/(tabs)/kanban?hub=mundo',
  saude: '/(tabs)/saude',
  saudeApoio: '/(tabs)/saude?section=apoio',
  saudeAcademia: '/(tabs)/saude?section=cuidados&care=academia',
  financeiro: '/(tabs)/financeiro',
  financasPlanilha: '/financas/planilha',
  financasPastas: '/financas/pastas',

  login: '/login',
  setup: '/setup',
  resetPassword: '/reset-password',
  termos: '/termos',
  privacidade: '/privacidade',

  agenda: '/agenda',
  anotacoes: '/anotacoes',
  diario: '/(tabs)/diario',
  apoio: '/apoio',
  axelHistorico: '/axel/historico',
  calmBoxBreathing: '/calm/box-breathing',
  cartas: '/cartas',
  colecao: '/colecao',
  comida: '/comida',
  configuracoes: '/configuracoes',
  desbloqueios: '/desbloqueios',
  foco: '/foco',
  habitos: '/habitos',
  juntos: '/juntos',
  ligas: '/ligas',
  lugares: '/lugares',
  maisDoDia: '/mais-do-dia',
  metasVida: '/metas-vida',
  meuJeito: '/meu-jeito',
  ofensiva: '/ofensiva',
  padroes: '/padroes',
  perfil: '/perfil',
  personalizarInicio: '/personalizar-inicio',
  planejarAmanha: '/planejar-amanha',
  preferencias: '/preferencias',
  preferenciasGeral: '/preferencias?tab=geral',
  relatorio: '/relatorio',
  relatorios: '/relatorios',
  ritmo: '/ritmo',
  semana: '/semana',
  seuAxel: '/seu-axel',
  sobrecarga: '/sobrecarga',
  academiaSessao: '/academia/sessao',
  treino: '/treino',
  treinoRotina: '/treino/rotina',
  treinoSessao: '/treino/sessao',
  treinoHistorico: '/treino/historico',

  // Metas juntos e Círculo (cast: os tipos gerados do router podem estar atrás)
  metas: '/metas' as Href,
  novaMeta: '/metas/nova' as Href,
  amigos: '/amigos' as Href,
} as const

export function mundoDiaRoute(dia: string)
{
  return `/(tabs)/kanban?hub=mundo&dia=${dia}` as const
}

export function taskRoute(id: string, aba?: 'espera')
{
  return aba ? (`/task/${id}?aba=${aba}` as const) : (`/task/${id}` as const)
}

export function pastaRoute(id: string)
{
  return `/pasta/${id}` as const
}

export function ligaRoute(id: string, convidar = false)
{
  return convidar ? (`/ligas/${id}?convidar=1` as const) : (`/ligas/${id}` as const)
}

export function focoRoute(taskId: string)
{
  return `/foco?taskId=${encodeURIComponent(taskId)}` as const
}

export function cuidadoRoute(care: string)
{
  return `/cuidado/${care}` as const
}

export function saudeCuidadoRoute(care: string)
{
  return `/(tabs)/saude?section=cuidados&care=${care}` as const
}

export function financasRoute(sub: string)
{
  return `/financas/${sub}` as const
}

export function goalHref(goalId: string, opts?: { convidar?: boolean }): Href
{
  return `/metas/${goalId}${opts?.convidar ? '?convidar=1' : ''}` as Href
}

export function goalInviteHref(code: string): Href
{
  return `/meta/${code.toUpperCase()}` as Href
}
