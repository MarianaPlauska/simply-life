import { useEffect, useState } from 'react'
import { Pressable, ScrollView, View } from 'react-native'
import { Modal } from '../../ui/Modal'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { TAB_BAR_CONTENT_HEIGHT } from '@simply-life/ui-tokens'
import { BOARD_MOVE_LABEL, describeDayPt, replanHeadline, type BoardMove } from '@simply-life/shared'
import { Text, CloseButton } from '../../ui'
import { useTheme } from '../../theme/ThemeProvider'
import { useBoardReplanStore } from '../../store/boardReplanStore'
import { useWorkspace } from '../../layout/useWorkspace'

const AUTO_HIDE_MS = 14000
const NOTICE_MS = 4000

/** Aviso discreto de alteração de datas ("N tarefas reagendadas · Ver · Desfazer"). */
export function BoardReplanToast()
{
  const { colors } = useTheme()
  const insets = useSafeAreaInsets()
  const { showRail } = useWorkspace()
  const batch = useBoardReplanStore((s) => s.lastBatch)
  const visibleId = useBoardReplanStore((s) => s.visibleBatchId)
  const notice = useBoardReplanStore((s) => s.notice)
  const dismiss = useBoardReplanStore((s) => s.dismiss)
  const undoBatch = useBoardReplanStore((s) => s.undoBatch)
  const [sheetOpen, setSheetOpen] = useState(false)
  const [busy, setBusy] = useState(false)

  const visible = Boolean(batch && visibleId === batch.id)

  useEffect(() =>
  {
    if (sheetOpen) return
    if (!visible && !notice) return
    const t = setTimeout(dismiss, visible ? AUTO_HIDE_MS : NOTICE_MS)
    return () => clearTimeout(t)
  }, [visible, notice, sheetOpen, dismiss])

  const bottom = showRail ? 24 : TAB_BAR_CONTENT_HEIGHT + Math.max(insets.bottom, 8) + 72

  if (!visible && !notice)
  {
    if (sheetOpen && batch) return <MovesSheet onClose={() => setSheetOpen(false)} />
    return <ProposalBanner bottom={bottom} />
  }

  const active = batch ? batch.moves.filter((m) => !batch.undone.includes(m.taskId)) : []

  return (
    <>
      <View
        pointerEvents="box-none"
        style={{ position: 'absolute', left: 16, right: 16, bottom, alignItems: 'center' }}
      >
        <View
          accessibilityRole="alert"
          style={{
            width: '100%',
            maxWidth: 520,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 10,
            paddingHorizontal: 14,
            backgroundColor: colors.elevated,
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: colors.hairlineStrong,
          }}
        >
          <Text variant="bodyStrong" style={{ flex: 1, fontSize: 14 }} numberOfLines={2}>
            {visible ? replanHeadline(active) : notice}
          </Text>
          {visible ? (
            <>
              <Pressable
                onPress={() => setSheetOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="Ver alterações de data"
                hitSlop={8}
                style={{ minHeight: 36, justifyContent: 'center', paddingHorizontal: 4 }}
              >
                <Text variant="caption" color={colors.brandInk} style={{ fontFamily: 'Roboto_700Bold' }}>
                  Ver
                </Text>
              </Pressable>
              <Pressable
                onPress={async () =>
                {
                  setBusy(true)
                  try
                  {
                    await undoBatch()
                  }
                  finally
                  {
                    setBusy(false)
                  }
                }}
                disabled={busy}
                accessibilityRole="button"
                accessibilityLabel="Desfazer alterações"
                hitSlop={8}
                style={{ minHeight: 36, justifyContent: 'center', paddingHorizontal: 4, opacity: busy ? 0.5 : 1 }}
              >
                <Text variant="caption" color={colors.brandInk} style={{ fontFamily: 'Roboto_700Bold' }}>
                  Desfazer
                </Text>
              </Pressable>
            </>
          ) : null}
          <CloseButton onPress={dismiss} label="Fechar aviso" size={32} />
        </View>
      </View>
      {sheetOpen ? <MovesSheet onClose={() => setSheetOpen(false)} /> : null}
    </>
  )
}

function MoveRow({ move, undone, onUndo }: { move: BoardMove; undone: boolean; onUndo: () => void })
{
  const { colors } = useTheme()
  return (
    <View
      style={{
        gap: 4,
        paddingVertical: 10,
        borderBottomWidth: 1,
        borderBottomColor: colors.hairline,
        opacity: undone ? 0.5 : 1,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Text variant="bodyStrong" style={{ flex: 1, fontSize: 14 }} numberOfLines={2}>
          {move.titulo}
        </Text>
        {undone ? (
          <Text variant="caption" muted>
            Desfeita
          </Text>
        ) : (
          <Pressable onPress={onUndo} accessibilityRole="button" accessibilityLabel={`Desfazer ${move.titulo}`} hitSlop={8}>
            <Text variant="caption" color={colors.brandInk} style={{ fontFamily: 'Roboto_700Bold' }}>
              Desfazer
            </Text>
          </Pressable>
        )}
      </View>
      <Text variant="caption" color={colors.brandInk}>
        {BOARD_MOVE_LABEL[move.kind]} · {describeDayPt(move.from)} → {describeDayPt(move.to)}
      </Text>
      <Text variant="caption" muted>
        {move.reason}
      </Text>
    </View>
  )
}

function MovesSheet({ onClose }: { onClose: () => void })
{
  const { colors, space } = useTheme()
  const insets = useSafeAreaInsets()
  const batch = useBoardReplanStore((s) => s.lastBatch)
  const undoMove = useBoardReplanStore((s) => s.undoMove)
  const undoBatch = useBoardReplanStore((s) => s.undoBatch)
  if (!batch) return null
  const pending = batch.moves.filter((m) => !batch.undone.includes(m.taskId)).length

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable onPress={onClose} style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
        <Pressable
          onPress={(e) => e.stopPropagation()}
          style={{
            maxHeight: '80%',
            backgroundColor: colors.canvas,
            borderTopWidth: 1,
            borderTopColor: colors.hairline,
            padding: space.lg,
            paddingBottom: Math.max(insets.bottom, space.lg),
            gap: space.sm,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text variant="section">Datas ajustadas</Text>
            <Pressable onPress={onClose} accessibilityRole="button" style={{ minHeight: 40, justifyContent: 'center' }}>
              <Text variant="label" color={colors.inkMuted}>Fechar</Text>
            </Pressable>
          </View>
          <Text variant="caption" muted>
            Apenas as datas mudaram. Itens desfeitos ficam com data fixa por 7 dias.
            {batch.stillOverloaded > 0
              ? ` ${batch.stillOverloaded === 1 ? '1 dia segue' : `${batch.stillOverloaded} dias seguem`} acima do tempo livre por prazo fixo.`
              : ''}
          </Text>
          <ScrollView style={{ flexGrow: 0 }}>
            {batch.moves.map((m) => (
              <MoveRow
                key={m.taskId}
                move={m}
                undone={batch.undone.includes(m.taskId)}
                onUndo={() => void undoMove(m.taskId)}
              />
            ))}
          </ScrollView>
          {pending > 0 ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => void undoBatch().then(onClose)}
              style={{ minHeight: 44, justifyContent: 'center', alignSelf: 'flex-end' }}
            >
              <Text variant="label" color={colors.brandInk}>
                Desfazer tudo
              </Text>
            </Pressable>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  )
}

function ProposalBanner({ bottom }: { bottom: number })
{
  const { colors, space } = useTheme()
  const insets = useSafeAreaInsets()
  const proposal = useBoardReplanStore((s) => s.proposal)
  const applyProposal = useBoardReplanStore((s) => s.applyProposal)
  const dismissProposal = useBoardReplanStore((s) => s.dismissProposal)
  const [open, setOpen] = useState(false)
  if (!proposal || proposal.moves.length === 0) return null
  const n = proposal.moves.length

  return (
    <>
      <View pointerEvents="box-none" style={{ position: 'absolute', left: 16, right: 16, bottom, alignItems: 'center' }}>
        <View
          accessibilityRole="alert"
          style={{
            width: '100%',
            maxWidth: 520,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 12,
            paddingVertical: 10,
            paddingHorizontal: 14,
            backgroundColor: colors.elevated,
            borderTopWidth: 1,
            borderBottomWidth: 1,
            borderColor: colors.hairlineStrong,
          }}
        >
          <Text variant="bodyStrong" style={{ flex: 1, fontSize: 14 }} numberOfLines={2}>
            {n === 1 ? 'Sugestão: ajustar 1 data' : `Sugestão: ajustar ${n} datas`}
          </Text>
          <Pressable onPress={() => setOpen(true)} accessibilityRole="button" accessibilityLabel="Ver sugestões de data" hitSlop={8}>
            <Text variant="caption" color={colors.brandInk} style={{ fontFamily: 'Roboto_700Bold' }}>Ver</Text>
          </Pressable>
          <CloseButton onPress={dismissProposal} label="Deixar como está" size={32} />
        </View>
      </View>
      {open ? (
        <Modal visible transparent animationType="none" onRequestClose={() => setOpen(false)}>
          <Pressable onPress={() => setOpen(false)} style={{ flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' }}>
            <Pressable
              onPress={(e) => e.stopPropagation()}
              style={{
                maxHeight: '80%',
                backgroundColor: colors.canvas,
                borderTopWidth: 1,
                borderTopColor: colors.hairline,
                padding: space.lg,
                paddingBottom: Math.max(insets.bottom, space.lg),
                gap: space.sm,
              }}
            >
              <Text variant="section">Sugestões de data</Text>
              <Text variant="caption" muted>
                Nada foi alterado ainda. Confirme abaixo ou mantenha como está.
              </Text>
              <ScrollView style={{ flexGrow: 0 }}>
                {proposal.moves.map((m) => (
                  <View key={m.taskId} style={{ gap: 4, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.hairline }}>
                    <Text variant="bodyStrong" style={{ fontSize: 14 }}>{m.titulo}</Text>
                    <Text variant="caption">{describeDayPt(m.from)} → {describeDayPt(m.to)}</Text>
                    <Text variant="caption" muted>{m.reason}</Text>
                  </View>
                ))}
              </ScrollView>
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 20, paddingTop: 4 }}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => { setOpen(false); dismissProposal() }}
                  style={{ minHeight: 44, justifyContent: 'center' }}
                >
                  <Text variant="label" color={colors.inkMuted}>Manter</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => { setOpen(false); void applyProposal() }}
                  style={{ minHeight: 44, justifyContent: 'center' }}
                >
                  <Text variant="label" color={colors.brandInk}>Aplicar</Text>
                </Pressable>
              </View>
            </Pressable>
          </Pressable>
        </Modal>
      ) : null}
    </>
  )
}
