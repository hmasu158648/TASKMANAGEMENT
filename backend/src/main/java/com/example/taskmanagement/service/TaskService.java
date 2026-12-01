package com.example.taskmanagement.service;

import com.example.taskmanagement.dto.CreateTaskRequest;
import com.example.taskmanagement.dto.TaskResponse;
import com.example.taskmanagement.entity.BoardColumn;
import com.example.taskmanagement.entity.Priority;
import com.example.taskmanagement.entity.PriorityLevel;
import com.example.taskmanagement.entity.SortMode;
import com.example.taskmanagement.entity.Task;
import com.example.taskmanagement.exception.InvalidInputException;
import com.example.taskmanagement.repository.BoardColumnRepository;
import com.example.taskmanagement.repository.PriorityLevelRepository;
import com.example.taskmanagement.repository.TaskRepository;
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

    /** 優先度順(高→中→低)。priority テーブルの sort_order(小さいほど高い)で並べる。 */
    private static final Comparator<Task> PRIORITY_ORDER =
            Comparator.comparingInt((Task t) -> t.getPriority().getSortOrder()).thenComparing(MANUAL_ORDER);

    /** 期限順(近い順。期限なしは最後)。 */
    private static final Comparator<Task> DUE_DATE_ORDER =
            Comparator.comparing(Task::getDueDate, Comparator.nullsLast(Comparator.naturalOrder()))
                    .thenComparing(MANUAL_ORDER);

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
        BoardColumn column = boardColumnRepository
                .findById(request.columnId())
                .orElseThrow(() -> new InvalidInputException("columnId", "列が見つかりません"));
        Priority code = request.priority() == null ? Priority.MEDIUM : request.priority();
        PriorityLevel priority = priorityLevelRepository
                .findByCode(code)
                .orElseThrow(() -> new IllegalStateException("優先度が登録されていません: " + code));

        Task task = new Task(request.title().trim(), column);
        task.setDescription(
                request.description() == null || request.description().isBlank() ? null : request.description());
        task.setPriority(priority);
        task.setDueDate(request.dueDate());
        task.setPosition(taskRepository.findMaxPosition(column.getId()) + 1);
        return TaskResponse.from(taskRepository.save(task));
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
        Task task = taskRepository
                .findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "タスクが見つかりません: id=" + id));
        return TaskResponse.from(task);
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
