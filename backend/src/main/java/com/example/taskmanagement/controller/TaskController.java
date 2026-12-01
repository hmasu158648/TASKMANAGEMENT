package com.example.taskmanagement.controller;

import com.example.taskmanagement.dto.CreateTaskRequest;
import com.example.taskmanagement.dto.MoveTaskRequest;
import com.example.taskmanagement.dto.TaskResponse;
import com.example.taskmanagement.dto.UpdateTaskRequest;
import com.example.taskmanagement.entity.Priority;
import com.example.taskmanagement.entity.SortMode;
import com.example.taskmanagement.service.TaskService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

@RestController
@RequestMapping("/api/tasks")
public class TaskController {

    private final TaskService taskService;

    public TaskController(TaskService taskService) {
        this.taskService = taskService;
    }

    /**
     * タスクの一覧・検索。条件は、すべて省略できる(組み合わせて使える)。
     * 値が不正(例: priority=XXX)なときは、400 になる。
     */
    @GetMapping
    public List<TaskResponse> list(
            @RequestParam(required = false) String q,
            @RequestParam(required = false) Priority priority,
            @RequestParam(required = false) Long columnId,
            @RequestParam(defaultValue = "MANUAL") SortMode sort) {
        return taskService.search(q, priority, columnId, sort);
    }

    /**
     * タスクの登録(F-01)。成功すると、201 Created と、登録したタスクを返す。
     * Location ヘッダーに、登録したタスクの URL(/api/tasks/{id})を入れる。
     * 入力が正しくないときは、400。
     */
    @PostMapping
    public ResponseEntity<TaskResponse> create(@Valid @RequestBody CreateTaskRequest request) {
        TaskResponse created = taskService.create(request);
        URI location = ServletUriComponentsBuilder.fromCurrentRequest()
                .path("/{id}")
                .buildAndExpand(created.id())
                .toUri();
        return ResponseEntity.created(location).body(created);
    }

    /**
     * タスクの内容の更新(F-02)。PUT は、「この内容で、丸ごと置き換える」メソッド。
     * 列(columnId)を変えると、ステータスの変更になる(移動先の列の末尾に入る)。
     * 見つからなければ 404、入力が正しくなければ 400。
     */
    @PutMapping("/{id}")
    public TaskResponse update(@PathVariable Long id, @Valid @RequestBody UpdateTaskRequest request) {
        return taskService.update(id, request);
    }

    /**
     * タスクの移動(並べ替え。F-20, F-21)。指定した列の、指定した位置に入れる。
     * PATCH は、「一部だけを変える」メソッド。ここでは、置き場所(列と位置)だけを変える。
     * 見つからなければ 404、入力が正しくなければ 400。
     */
    @PatchMapping("/{id}/move")
    public TaskResponse move(@PathVariable Long id, @Valid @RequestBody MoveTaskRequest request) {
        return taskService.move(id, request);
    }

    /**
     * タスクの削除(F-03)。物理削除(データベースから、行そのものを消す)。
     * 成功すると、204 No Content(本文なし)。見つからなければ、404(2 回目の削除も、404)。
     */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> delete(@PathVariable Long id) {
        taskService.delete(id);
        return ResponseEntity.noContent().build();
    }

    /** タスクの詳細。見つからなければ、404。 */
    @GetMapping("/{id}")
    public TaskResponse get(@PathVariable Long id) {
        return taskService.get(id);
    }
}
