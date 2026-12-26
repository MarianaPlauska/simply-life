import { useRef } from 'react'
import { Animated, Modal as RNModal, PanResponder, Platform, Pressable, View, type ModalProps } from 'react-native'
import { useWorkspace } from '../layout/useWorkspace'
import { useTheme } from '../theme/ThemeProvider'
import { hapticSelect } from '../lib/haptics'
import { SheetSurface } from './surface'

/** Largura das fichas no computador: o suficiente para um formulário, sem esticar botões. */
export const DESKTOP_SHEET_WIDTH = 560

/** quanto arrastar para baixo (px) para fechar a ficha no celular */
const DRAG_CLOSE = 110

type Props = ModalProps & {
  /** ocupa a tela toda também no computador (ex.: animação de comemoração) */
  fullWidth?: boolean
  /** desliga o arrastar para fechar (ex.: telas que não são fichas de baixo) */
  noDrag?: boolean
}

/**
 * Modal do app.
 * Celular: o Modal do React Native, e dá para arrastar a ficha para baixo para fechar.
 * Tablet (em pé ou deitado) e computador: as fichas ficam numa coluna centrada de
 * layout.folhaLargura (máx. 560dp), com os lados escurecidos fechando ao tocar.
 */
export function Modal({ children: content, fullWidth, noDrag, ...props }: Props)
{
  const children = <SheetSurface value>{content}</SheetSurface>
  const { showRail, layout } = useWorkspace()
  const { colors } = useTheme()
  const close = () => props.onRequestClose?.(undefined as never)

  // arrastar para fechar: só quando o gesto é claramente para baixo, para não brigar com a rolagem
  const dragY = useRef(new Animated.Value(0)).current
  const closeRef = useRef(close)
  closeRef.current = close
  const pan = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_e, g) => g.dy > 16 && g.dy > Math.abs(g.dx) * 2,
      onPanResponderMove: (_e, g) => dragY.setValue(Math.max(0, g.dy)),
      onPanResponderRelease: (_e, g) =>
      {
        if (g.dy > DRAG_CLOSE || g.vy > 1.2)
        {
          hapticSelect()
          closeRef.current()
          // volta ao lugar depois de fechar, pronto para a próxima vez
          setTimeout(() => dragY.setValue(0), 300)
          return
        }
        Animated.spring(dragY, { toValue: 0, useNativeDriver: true, bounciness: 4 }).start()
      },
      onPanResponderTerminate: () =>
        Animated.spring(dragY, { toValue: 0, useNativeDriver: true }).start(),
    }),
  ).current

  const native = Platform.OS !== 'web'
  const centered = (layout.folhaCentral || showRail) && !fullWidth && Boolean(props.transparent)
  const sheetWidth = layout.folhaLargura

  const side = centered ? (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Fechar"
      onPress={close}
      style={{ flex: 1, backgroundColor: colors.overlay }}
    />
  ) : null

  if (native)
  {
    // Android: o fundo escuro cobre também a barra de status, como numa ficha nativa
    const statusBarTranslucent = props.statusBarTranslucent ?? Boolean(props.transparent)
    if (centered)
    {
      const inner = noDrag ? (
        <View style={{ width: sheetWidth, maxWidth: '100%' }}>{children}</View>
      ) : (
        <Animated.View style={{ width: sheetWidth, maxWidth: '100%', transform: [{ translateY: dragY }] }} {...pan.panHandlers}>
          {children}
        </Animated.View>
      )
      return (
        <RNModal {...props} statusBarTranslucent={statusBarTranslucent}>
          <View style={{ flex: 1, flexDirection: 'row' }}>
            {side}
            {inner}
            {side}
          </View>
        </RNModal>
      )
    }
    if (noDrag || !props.transparent || fullWidth)
    {
      return <RNModal {...props} statusBarTranslucent={statusBarTranslucent}>{children}</RNModal>
    }
    return (
      <RNModal {...props} statusBarTranslucent={statusBarTranslucent}>
        <Animated.View style={{ flex: 1, transform: [{ translateY: dragY }] }} {...pan.panHandlers}>
          {children}
        </Animated.View>
      </RNModal>
    )
  }

  if (!centered) return <RNModal {...props}>{children}</RNModal>

  return (
    <RNModal {...props}>
      <View style={{ flex: 1, flexDirection: 'row' }}>
        {side}
        <View style={{ width: sheetWidth, maxWidth: '100%' }}>{children}</View>
        {side}
      </View>
    </RNModal>
  )
}
