import { useEffect, useMemo, useRef, type ReactNode } from 'react'
import { BottomSheetModal, BottomSheetScrollView } from '@gorhom/bottom-sheet'
import { useTheme } from '../../theme/ThemeProvider'

/** Folha nativa: 55% ao abrir, 92% ao puxar, fecha ao descer. */
export function FolhaNativa({ onClose, children }: { onClose: () => void; children: ReactNode })
{
  const ref = useRef<BottomSheetModal>(null)
  const fechou = useRef(false)
  const { colors } = useTheme()
  const snaps = useMemo(() => ['55%', '92%'], [])

  useEffect(() =>
  {
    const id = requestAnimationFrame(() => ref.current?.present())
    return () => cancelAnimationFrame(id)
  }, [])

  return (
    <BottomSheetModal
      ref={ref}
      snapPoints={snaps}
      enableDynamicSizing={false}
      enablePanDownToClose
      keyboardBehavior="extend"
      keyboardBlurBehavior="restore"
      enableBlurKeyboardOnGesture
      onDismiss={() =>
      {
        if (fechou.current) return
        fechou.current = true
        onClose()
      }}
      backgroundStyle={{ backgroundColor: colors.elevated }}
      handleIndicatorStyle={{ backgroundColor: colors.hairlineStrong, width: 36 }}
    >
      <BottomSheetScrollView keyboardShouldPersistTaps="handled">
        {children}
      </BottomSheetScrollView>
    </BottomSheetModal>
  )
}
