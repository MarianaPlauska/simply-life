import { Platform } from 'react-native'

type BackRouter = {
  canGoBack?: () => boolean
  back: () => void
  replace: (href: never) => void
}

function currentPath(): string
{
  if (typeof window === 'undefined') return ''
  return window.location.pathname
}

/**
 * '/(tabs)' sozinho aponta para o grupo, não para uma tela: sem as abas montadas
 * (tela aberta direto, por aviso ou link) o replace parava num carregando eterno.
 * Grupo some do caminho: '/(tabs)' vira '/', '/(tabs)/saude' vira '/saude'.
 */
function normalizarDestino(href: string): string
{
  const limpo = href.replace(/\/\([^/)]+\)/g, '')
  return limpo.startsWith('/') ? limpo : `/${limpo}`
}

/**
 * Volta de verdade. No navegador o back() do roteador muitas vezes não muda a página,
 * então se a URL continuar igual a gente abre o destino de reserva.
 * Sem histórico do app não usa o do navegador: ele pode sair do app (aba nova, outro site).
 */
export function safeBack(router: BackRouter, fallback: string): void
{
  fallback = normalizarDestino(fallback)
  const before = currentPath()
  const leave = () =>
  {
    if (currentPath() === before) router.replace(fallback as never)
  }

  if (router.canGoBack?.())
  {
    router.back()
    if (Platform.OS === 'web') setTimeout(leave, 80)
    return
  }

  router.replace(fallback as never)
}
