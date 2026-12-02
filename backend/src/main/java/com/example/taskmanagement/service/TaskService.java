package com.example.taskmanagement.service;

import com.example.taskmanagement.dto.CreateTaskRequest;
import com.example.taskmanagement.dto.MoveTaskRequest;
import com.example.taskmanagement.dto.TaskResponse;
import com.example.taskmanagement.dto.UpdateTaskRequest;
import com.example.taskmanagement.entity.BoardColumn;
import com.example.taskmanagement.entity.Priority;
import com.example.taskmanagement.entity.PriorityLevel;
import com.example.taskmanagement.entity.SortMode;
import com.example.taskmanagement.entity.Task;
import com.example.taskmanagement.exception.InvalidInputException;
import com.example.taskmanagement.repository.BoardColumnRepository;
import com.example.taskmanagement.repository.PriorityLevelRepository;
import com.example.taskmanagement.repository.TaskRepository;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional(readOnly = true)
public class TaskService {

    /** 手動の並び順: 列の並び順 → カードの並び順 → ID。ほかの並び順の、同順位のときにも使う。 */
    private static final Comparator<Task> MANUAL_ORDER =
            Comparator.comparingInt((Task t) -> t.getColumn().getPosition())
                    .thenComparingInt(Task::getPosition)
                    .thenComparing(Task::getId);

    /** 優先度(高→中→低)。priority テーブルの sort_order(小さいほど高い)で比べる。 */
    private static final Comparator<Task> BY_PRIORITY =
            Comparator.comparingInt((Task t) -> t.getPriority().getSortOrder());

    /** 期限(近い順。期限なしは最後)。 */
    private static final Comparator<Task> BY_DUE_DATE =
            Comparator.comparing(Task::getDueDate, Comparator.nullsLast(Comparator.naturalOrder()));

    /** 優先度順。同じ優先度の中は、期限が近い順(F-42。画面の sort.ts と同じ決まり)。 */
    private static final Comparator<Task> PRIORITY_ORDER =
            BY_PRIORITY.thenComparing(BY_DUE_DATE).thenComparing(MANUAL_ORDER);

    /** 期限順。同じ期限の中は、優先度が高い順(F-42。画面の sort.ts と同じ決まり)。 */
    private static final Comparator<Task> DUE_DATE_ORDER =
            BY_DUE_DATE.thenComparing(BY_PRIORITY).thenComparing(MANUAL_ORDER);

    private final TaskRepository taskRepository;
    private final BoardColumnRepository boardColumnRepository;
    private final PriorityLevelRepository priorityLevelRepository;

    public TaskService(
            TaskRepository taskRepository,
            BoardColumnRepository boardColumnRepository,
            PriorityLevelRepository priorityLevelRepository) {
        this.taskRepository = taskRepository;
        this.boardColumnRepository = boardColumnRepository;
        this.priorityLevelRepository = priorityLevelRepository;
    }

    /**
     * タスクを登録する(F-01, F-30)。指定した列の、末尾に追加する。
     * 優先度を省略したときは、MEDIUM(中)にする。存在しない列を指定したときは、400。
     * 読み取り専用ではない(書き込む)ので、クラス全体の設定を、上書きしている。
     */
    @Transactional
    public TaskResponse create(CreateTaskRequest request) {
        BoardColumn column = findColumn(request.columnId());
        PriorityLevel priority = findPriority(request.priority() == null ? Priority.MEDIUM : request.priority());

        Task task = new Task(request.title().trim(), column);
        task.setDescription(blankToNull(request.description()));
        task.setPriority(priority);
        task.setDueDate(request.dueDate());
        task.setPosition(taskRepository.findMaxPosition(column.getId()) + 1);
        return TaskResponse.from(taskRepository.save(task));
    }

    /**
     * タスクの内容を更新する(F-02, F-30)。PUT なので、タイトル・説明・優先度・期限・列を、丸ごと置き換える。
     * 列が変わったとき(ステータスの変更)は、移動先の列の末尾に入り、元の列の位置は、詰め直される。
     * 存在しない ID は 404、存在しない列は 400。
     */
    @Transactional
    public TaskResponse update(Long id, UpdateTaskRequest request) {
        Task task = findTask(id);
        BoardColumn column = findColumn(request.columnId());
        PriorityLevel priority = findPriority(request.priority());

        task.setTitle(request.title().trim());
        task.setDescription(blankToNull(request.description()));
        task.setPriority(priority);
        task.setDueDate(request.dueDate());
        if (!column.getId().equals(task.getColumn().getId())) {
            placeAt(task, column, Integer.MAX_VALUE);
        }
        // 更新日時(@PreUpdate)を、返す内容に反映するため、いったん、データベースに書き込む
        return TaskResponse.from(taskRepository.saveAndFlush(task));
    }

    /**
     * タスクを移動する(ドラッグ&ドロップでの並べ替え。F-20, F-21, F-30)。
     * 指定した列の、指定した位置に入れる(同じ列の中での並び替えも、同じ)。
     * 存在しない ID は 404、存在しない列は 400。
     */
    @Transactional
    public TaskResponse move(Long id, MoveTaskRequest request) {
        Task task = findTask(id);
        BoardColumn target = findColumn(request.columnId());
        placeAt(task, target, request.position());
        return TaskResponse.from(taskRepository.saveAndFlush(task));
    }

    /**
     * タスクを削除する(F-03, F-30)。物理削除: データベースから、行そのものを消す(元に戻せない)。
     * 消したあと、同じ列の残りの position を、0 から振り直す(欠番を残さない)。存在しない ID は 404。
     */
    @Transactional
    public void delete(Long id) {
        Task task = findTask(id);
        Long columnId = task.getColumn().getId();
        taskRepository.delete(task);

        List<Task> rest = new ArrayList<>(taskRepository.findByColumnIdOrderByPositionAscIdAsc(columnId));
        rest.removeIf(t -> t.getId().equals(id));
        renumber(rest);
    }

    /**
     * タスクを、移動先の列の、index の位置(0 が先頭)に入れ、影響する列の position を、0 から振り直す。
     * index が範囲外(列のカード数以上)なら、末尾に入れる。
     *
     * 振り直すので、position は、いつも 0, 1, 2…と、欠番も重複もない。途中で、一時的に重複しても、
     * UNIQUE 制約は、遅延チェック(V5)なので、トランザクションの最後に、重複がなければ成功する。
     */
    private void placeAt(Task task, BoardColumn target, int index) {
        BoardColumn source = task.getColumn();

        List<Task> targetTasks = new ArrayList<>(taskRepository.findByColumnIdOrderByPositionAscIdAsc(target.getId()));
        targetTasks.removeIf(t -> t.getId().equals(task.getId()));

        if (!source.getId().equals(target.getId())) {
            // 別の列へ移るとき: 元の列の位置を、詰め直す
            List<Task> sourceTasks =
                    new ArrayList<>(taskRepository.findByColumnIdOrderByPositionAscIdAsc(source.getId()));
            sourceTasks.removeIf(t -> t.getId().equals(task.getId()));
            renumber(sourceTasks);
        }

        targetTasks.add(Math.max(0, Math.min(index, targetTasks.size())), task);
        task.setColumn(target);
        renumber(targetTasks);
    }

    private static void renumber(List<Task> tasks) {
        for (int i = 0; i < tasks.size(); i++) {
            tasks.get(i).setPosition(i);
        }
    }

    private Task findTask(Long id) {
        return taskRepository
                .findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "タスクが見つかりません: id=" + id));
    }

    private BoardColumn findColumn(Long id) {
        return boardColumnRepository
                .findById(id)
                .orElseThrow(() -> new InvalidInputException("columnId", "列が見つかりません"));
    }

    private PriorityLevel findPriority(Priority code) {
        return priorityLevelRepository
                .findByCode(code)
                .orElseThrow(() -> new IllegalStateException("優先度が登録されていません: " + code));
    }

    /** 空・空白だけの文字は、null(未設定)として保存する。 */
    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text;
    }

    /** タスクを検索する(F-40, F-41, F-42)。指定しなかった条件は、使わない。 */
    public List<TaskResponse> search(String q, Priority priority, Long columnId, SortMode sort) {
        Specification<Task> spec = fetchColumn();
        if (q != null && !q.isBlank()) {
            spec = spec.and(titleContains(q.trim()));
        }
        if (priority != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("priority").get("code"), priority));
        }
        if (columnId != null) {
            spec = spec.and((root, query, cb) -> cb.equal(root.get("column").get("id"), columnId));
        }
        return taskRepository.findAll(spec).stream()
                .sorted(comparatorFor(sort))
                .map(TaskResponse::from)
                .toList();
    }

    /** タスクを 1 件取得する。見つからなければ、404。 */
    public TaskResponse get(Long id) {
        return TaskResponse.from(findTask(id));
    }

    private static Comparator<Task> comparatorFor(SortMode sort) {
        return switch (sort == null ? SortMode.MANUAL : sort) {
            case MANUAL -> MANUAL_ORDER;
            case PRIORITY -> PRIORITY_ORDER;
            case DUE_DATE -> DUE_DATE_ORDER;
        };
    }

    /** 列と優先度も、一緒に読み込む(1 件ずつ読み込む無駄を、避けるため)。 */
    private static Specification<Task> fetchColumn() {
        return (root, query, cb) -> {
            root.fetch("column");
            root.fetch("priority");
            return cb.conjunction();
        };
    }

    /** タイトルに、指定の文字を含む(大文字・小文字を区別しない)。% と _ は、ふつうの文字として扱う。 */
    private static Specification<Task> titleContains(String q) {
        String escaped = q.toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return (root, query, cb) -> cb.like(cb.lower(root.get("title")), "%" + escaped + "%", '\\');
    }
}
