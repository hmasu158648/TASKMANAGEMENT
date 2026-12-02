import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { taskDragId } from '../dnd'
import type { Task } from '../types'
import { Card } from './Card'

interface Props {
  task: Task
  today?: string
  done?: boolean
  onOpen?: (task: Task) => void
  onDelete?: (task: Task) => void
  /** ドラッグ中の、「ここに入ります」の横線(このカードの、上か下)。 */
  marker?: 'before' | 'after' | null
  /** true のとき、ドラッグできない(検索・絞り込み中)。 */
  disabled?: boolean
}

/** ドラッグ&ドロップで並べ替えられるカード。dnd-kit の useSortable で、Card に、つかむ機能を足す。 */
export function SortableCard({
  task,
  today,
  done,
  onOpen,
  onDelete,
  marker = null,
  disabled = false,
}: Props) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: taskDragId(task.id),
    disabled,
    data: { type: 'task', columnId: task.columnId },
  })
  return (
    <Card
      task={task}
      today={today}
      done={done}
      onOpen={onOpen}
      onDelete={onDelete}
      marker={marker}
      innerRef={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      dragging={isDragging}
      handleProps={{ ...attributes, ...listeners }}
    />
  )
}
