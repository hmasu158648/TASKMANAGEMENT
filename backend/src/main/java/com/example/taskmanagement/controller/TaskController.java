package com.example.taskmanagement.controller;

import com.example.taskmanagement.dto.CreateTaskRequest;
import com.example.taskmanagement.dto.TaskResponse;
import com.example.taskmanagement.entity.Priority;
import com.example.taskmanagement.entity.SortMode;
import com.example.taskmanagement.service.TaskService;
import jakarta.validation.Valid;
import java.net.URI;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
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

    /** タスクの詳細。見つからなければ、404。 */
    @GetMapping("/{id}")
    public TaskResponse get(@PathVariable Long id) {
        return taskService.get(id);
    }
}
