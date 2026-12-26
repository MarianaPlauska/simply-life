import type { ReactNode } from 'react'
import {
  ScrollView,
  View,
  RefreshControl,
  type ViewProps,
  StyleSheet,
  useWindowDimensions,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { COMPONENT_SPEC } from '@simply-life/ui-tokens'
import { useTheme } from '../theme/ThemeProvider'
import { useWorkspace } from '../layout/useWorkspace'
import { tabBarScreenPadding } from './chrome'

type ScreenProps = ViewProps & {
  scroll?: boolean
  padded?: boolean
  /** Reserva espaço da tab bar flutuante (ignorado no desktop com sidebar) */
  tabBarInset?: boolean
  refreshing?: boolean
  onRefresh?: () => void
  /** Camada de fundo atrás do conteúdo (ex.: fundo do quadro desbloqueado) */
  backdrop?: ReactNode
  /** Cabeçalho que não rola com o conteúdo (título da tela). */
  header?: ReactNode
  /**
   * Abas principais (Início, Tarefas, Saúde, Finanças): o TabShell cuida da largura.
   * Sem isso, no computador a tela vira uma coluna de leitura centrada.
   */
  wide?: boolean
}

/** Coluna das telas avulsas no computador (Perfil, Juntos, Configurações...). */
export const DESKTOP_PAGE_WIDTH = 820

export function Screen({
  children,
  scroll,
  padded = true,
  tabBarInset = true,
  refreshing,
  onRefresh,
  backdrop,
  header,
  wide,
  style,
  ...rest
}: ScreenProps)
{
  const { colors } = useTheme()
  const { showRail, isTabletPortrait, padH, layout } = useWorkspace()
  const insets = useSafeAreaInsets()
  const { width: vw } = useWindowDimensions()
  // Com barra lateral: sem padding da tab bar mobile
  const useTabPad = tabBarInset && !showRail
  const bottom = useTabPad
    ? tabBarScreenPadding(insets.bottom)
    : Math.max(insets.bottom, 16)
  // Com rail: padding do conteúdo vem do TabShell (ou page); sem rail vem do Screen
  const hPad = showRail
    ? 0
    : isTabletPortrait
      ? padH
      : vw < 360
        ? COMPONENT_SPEC.Screen.paddingHorizontalNarrow
        : COMPONENT_SPEC.Screen.paddingHorizontal

  // Telas avulsas (Perfil, Configurações, tarefa, cuidado, seção financeira):
  // centralizadas com margem proporcional tanto no tablet em pé quanto no computador
  const standaloneTabletOrDesk = (showRail || isTabletPortrait) && !wide
  const pageMax = isTabletPortrait ? layout.larguraConteudo : DESKTOP_PAGE_WIDTH
  const page = standaloneTabletOrDesk
    ? {
        width: '100%' as const,
        maxWidth: pageMax + padH * 2,
        alignSelf: 'center' as const,
        paddingHorizontal: padH,
        paddingTop: showRail ? (isTabletPortrait ? 16 : 24) : 12,
      }
    : null

  const pad = padded
    ? {
        paddingHorizontal: hPad,
        paddingBottom: bottom,
        ...(showRail ? { flexGrow: 1 } : null),
        ...page,
      }
    : { paddingBottom: bottom, ...page }

  // Header fixo (ex.: Tarefas no tablet Android): nunca cola na barra lateral
  const headerWrapStyle = showRail
    ? {
        paddingHorizontal: padH,
        backgroundColor: colors.canvas,
        width: '100%' as const,
        maxWidth: isTabletPortrait ? undefined : 1280,
        alignSelf: 'center' as const,
      }
    : {
        paddingHorizontal: hPad,
        backgroundColor: colors.canvas,
        width: '100%' as const,
        maxWidth: isTabletPortrait ? layout.larguraConteudo + padH * 2 : undefined,
        alignSelf: isTabletPortrait ? ('center' as const) : undefined,
      }

  const refresh =
    onRefresh != null ? (
      <RefreshControl
        refreshing={Boolean(refreshing)}
        onRefresh={onRefresh}
        tintColor={colors.axel}
        colors={[colors.axel]}
      />
    ) : undefined

  const frame = [styles.flex, { backgroundColor: colors.canvas }]

  if (scroll)
  {
    return (
      <View style={frame}>
        {backdrop}
        <SafeAreaView style={[styles.flex, { backgroundColor: 'transparent' }]} edges={['top']}>
          {header ? <View style={headerWrapStyle}>{header}</View> : null}
          <ScrollView
            contentContainerStyle={[pad, style]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            refreshControl={refresh}
            {...rest}
          >
            {children}
          </ScrollView>
        </SafeAreaView>
      </View>
    )
  }

  return (
    <View style={frame}>
      {backdrop}
      <SafeAreaView style={[styles.flex, { backgroundColor: 'transparent' }]} edges={['top']}>
        {header ? <View style={headerWrapStyle}>{header}</View> : null}
        <View style={[styles.flex, pad, style]} {...rest}>
          {children}
        </View>
      </SafeAreaView>
    </View>
  )
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
})
