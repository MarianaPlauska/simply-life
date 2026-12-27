import { useMemo, useState } from 'react'
import { ScrollView, View, useWindowDimensions } from 'react-native'
import {
  groupTasksByDueBucket,
  type DueBucket,
  type MobileTask,
  type TaskStatus,
} from '@simply-life/shared'
import { Text, Chip, PrimaryButton, EmptyState } from '../../ui'
import { Icon } from '../../ui/Icon'
import { AgendaLoadPane } from './reports/AgendaLoadPane'
import { useTheme } from '../../theme/ThemeProvider'
import { useWorkspace } from '../../layout/useWorkspace'
import { useAuthStore } from '../../store/authStore'
import { useDataStore } from '../../store/dataStore'
import { useCaptureStore } from '../../store/captureStore'
import { MoveTaskSheet } from './MoveTaskSheet'
import { MoveStatusSheet } from './MoveStatusSheet'
import { KanbanBoardCard } from './KanbanBoardCard'
import { useWebDesk } from '../dashboard/web/webBox'
import { WebBoardColumns } from './web/WebBoardColumns'
import { WebSegmented } from './web/WebListParts'
import { LEX } from './web/kanbanWeb'
import { DESKTOP_CONTENT_MAX } from '../dashboard/TabShell'

type Props = {
  tasks: MobileTask[]
}

type BoardKind = 'prazo' | 'status' | 'agenda'

const COL_ICON: Record<string, keyof typeof Icon.glyphMap> = {
  vencido: 'alert-circle',
  hoje: 'sunny',
  esta_semana: 'calendar',
  proxima_semana: 'time',
  sem_prazo: 'ellipse',
  todo: 'ellipse',
  doing: 'play',
  done: 'checkmark-circle',
}
const STATUS_COLS: { id: TaskStatus; label: string }[] = [
  { id: 'todo', label: 'A fazer' },
  { id: 'doing', label: 'Fazendo' },
  { id: 'done', label: 'Feito' },
]

type Group = { id: string; label: string; tasks: MobileTask[] }

function BoardColumn({
  group,
  width,
  minHeight,
  onToggle,
  onLongPress,
  onAdd,
}: {
  group: Group
  width?: number
  minHeight: number
  onToggle: (id: string) => void
  onLongPress: (id: string) => void
  onAdd: () => void
})
{
  const { colors } = useTheme()
  const icon = COL_ICON[group.id] ?? 'ellipse'

  return (
    <View
      style={{
        width: width ?? '100%',
        gap: 6,
        borderTopWidth: 2,
        borderTopColor: colors.hairlineStrong,
        paddingTop: 10,
        minHeight,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 32 }}>
        <Icon name={icon} size={16} color={colors.inkMuted} />
        <Text variant="bodyStrong" style={{ flex: 1 }} numberOfLines={1}>
          {group.label}
        </Text>
        <Text variant="caption" muted style={{ fontVariant: ['tabular-nums'] }}>
          {group.tasks.length}
        </Text>
      </View>
      {group.tasks.length === 0 ? (
        <Text variant="caption" muted style={{ paddingVertical: 8 }}>Nada aqui</Text>
      ) : group.tasks.map((t) => (
        <KanbanBoardCard
          key={t.id}
          task={t}
          onToggle={() => onToggle(t.id)}
          onLongPress={() => onLongPress(t.id)}
        />
      ))}
      <PrimaryButton
        label="Nova tarefa"
        variant="link"
        size="sm"
        icon="add"
        onPress={onAdd}
      />
    </View>
  )
}

export function DueBucketColumns({ tasks }: Props)
{
  const { space, colors } = useTheme()
  const { layout, isTabletPortrait, usableWidth, padH, height } = useWorkspace()
  const compact = layout.classe === 'compact'
  // computador: alternador e colunas todas à vista; celular e tablet adaptam pela largura útil
  const desk = useWebDesk()
  const { width: winW } = useWindowDimensions()
  const isGuest = useAuthStore((s) => s.isGuest)
  const toggleTaskDone = useDataStore((s) => s.toggleTaskDone)
  const moveTaskBucket = useDataStore((s) => s.moveTaskBucket)
  const setTaskStatus = useDataStore((s) => s.setTaskStatus)
  const openCapture = useCaptureStore((s) => s.openCapture)
  const [kind, setKind] = useState<BoardKind>('prazo')
  const [moveId, setMoveId] = useState<string | null>(null)
  const [medida, setMedida] = useState(0)

  const prazoGroups = useMemo(() => groupTasksByDueBucket(tasks), [tasks])
  const statusGroups = useMemo(
    () =>
      STATUS_COLS.map((col) => ({
        id: col.id,
        label: col.label,
        tasks: tasks.filter((t) => t.status === col.id),
      })),
    [tasks],
  )
  const groups = (kind === 'status' ? statusGroups : prazoGroups) as Group[]
  // tablet (em pé ou deitado): colunas dividem a largura útil real (mín. 260); excedentes ficam na rolagem
  const estimada = !compact ? Math.min(usableWidth, DESKTOP_CONTENT_MAX) - padH * 2 : 0
  const areaW = medida || estimada
  const cabem = areaW > 0 ? Math.max(1, Math.min(groups.length, Math.floor((areaW + 12) / (260 + 12)))) : 1
  const colW = areaW > 0 ? Math.floor((areaW - 12 * (cabem - 1)) / cabem) : Math.min(winW - 48, 340)
  const boardW = compact ? Math.min(Math.round(winW * 0.78), 300) : colW
  const colMinH = isTabletPortrait ? Math.max(260, Math.round(height * 0.42)) : 180
  const pageW = boardW + 12

  const toggle = (id: string) => void toggleTaskDone(id, isGuest)
  const add = () => openCapture('task')

  const openCount = tasks.filter((t) => t.status !== 'done').length

  return (
    <View style={{ gap: space.md }}>
      {desk ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16, flexWrap: 'wrap' }}>
          <WebSegmented
            options={[
              { id: 'prazo', label: 'Por prazo' },
              { id: 'status', label: 'Por status' },
              { id: 'agenda', label: 'Agenda' },
            ]}
            value={kind}
            onChange={setKind}
          />
          <Text style={[LEX.regular, { fontSize: 14, lineHeight: 20, color: colors.inkMuted }]}>
            {kind === 'agenda'
              ? 'Compromissos e tarefas contra o tempo livre, das 8h às 18h.'
              : kind === 'status'
                ? 'Tarefas por andamento. O botão de mover aparece ao passar o mouse no cartão.'
                : 'Tarefas abertas por quando vencem. O botão de mover aparece ao passar o mouse no cartão.'}
          </Text>
        </View>
      ) : (
        <>
          <View style={{ flexDirection: 'row', gap: 12, flexWrap: 'wrap' }}>
            <Chip label="Prazo" active={kind === 'prazo'} onPress={() => setKind('prazo')} />
            <Chip label="Status" active={kind === 'status'} onPress={() => setKind('status')} />
            <Chip label="Agenda" active={kind === 'agenda'} onPress={() => setKind('agenda')} />
          </View>
        </>
      )}

      {/* Agenda: carga da semana e prazos em risco, perto de onde os prazos moram */}
      {kind === 'agenda' ? <AgendaLoadPane tasks={tasks} embedded /> : null}
      {kind === 'agenda' ? null : (
      <>

      {openCount === 0 ? (
        <EmptyState
          title="Nenhuma tarefa aberta"
          body="Crie uma tarefa com data de vencimento para ela aparecer nas colunas de prazo."
          icon="calendar-outline"
        />
      ) : null}

      {desk ? (
        <WebBoardColumns groups={groups} onToggle={toggle} onMove={setMoveId} onAdd={add} />
      ) : (
        <ScrollView
          horizontal
          onLayout={(e) => setMedida(Math.round(e.nativeEvent.layout.width))}
          nestedScrollEnabled
          decelerationRate="fast"
          snapToInterval={pageW}
          snapToAlignment="start"
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 12, paddingRight: compact ? 8 : 0 }}
        >
          {groups.map((g) => (
            <BoardColumn
              key={g.id}
              group={g}
              width={boardW}
              minHeight={colMinH}
              onToggle={toggle}
              onLongPress={setMoveId}
              onAdd={add}
            />
          ))}
        </ScrollView>
      )}

      {kind === 'prazo' ? (
        <MoveTaskSheet
          visible={Boolean(moveId)}
          onClose={() => setMoveId(null)}
          onPick={(bucket: DueBucket) =>
          {
            if (moveId) void moveTaskBucket(moveId, bucket, isGuest)
          }}
        />
      ) : (
        <MoveStatusSheet
          visible={Boolean(moveId)}
          onClose={() => setMoveId(null)}
          onPick={(status) =>
          {
            if (moveId) void setTaskStatus(moveId, status, isGuest)
          }}
        />
      )}
      </>
      )}
    </View>
  )
}
