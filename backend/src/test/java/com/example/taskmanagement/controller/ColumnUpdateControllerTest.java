package com.example.taskmanagement.controller;

import static org.hamcrest.Matchers.contains;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.taskmanagement.entity.BoardColumn;
import com.example.taskmanagement.entity.Priority;
import com.example.taskmanagement.entity.SortMode;
import com.example.taskmanagement.entity.Task;
import com.example.taskmanagement.repository.BoardColumnRepository;
import com.example.taskmanagement.repository.PriorityLevelRepository;
import com.example.taskmanagement.repository.TaskRepository;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * 列の更新 API(PATCH /api/columns/{id}。列ごとの並び順の選択 sortMode。F-42)のテスト。
 * 実際の PostgreSQL を使い、テストごとに取り消す(TaskControllerTest と同じ方式)。
 */
@SpringBootTest(properties = "spring.flyway.ignore-migration-patterns=repeatable:missing")
@AutoConfigureMockMvc
@Transactional
class ColumnUpdateControllerTest {

    @Autowired MockMvc mvc;
    @Autowired BoardColumnRepository columnRepository;
    @Autowired TaskRepository taskRepository;
    @Autowired PriorityLevelRepository priorityLevelRepository;
    @Autowired JdbcTemplate jdbc;

    BoardColumn col;
    BoardColumn other;

    @BeforeEach
    void setUp() {
        // 既存の列や、ほかのテストの列と、重ならない位置に置く
        col = columnRepository.save(new BoardColumn("[col]列", 4000));
        other = columnRepository.save(new BoardColumn("[col]別の列", 4001));
    }

    private ResultActions patchColumn(Long id, String json) throws Exception {
        return mvc.perform(patch("/api/columns/{id}", id).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    @Test
    void 並び順の選択を更新でき_更新後の列が返る() throws Exception {
        patchColumn(col.getId(), "{\"sortMode\":\"PRIORITY\"}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(col.getId()))
                .andExpect(jsonPath("$.title").value("[col]列"))
                .andExpect(jsonPath("$.position").value(4000))
                .andExpect(jsonPath("$.sortMode").value("PRIORITY"));
    }

    @Test
    void 更新した選択は_取得し直しても残る() throws Exception {
        patchColumn(col.getId(), "{\"sortMode\":\"DUE_DATE\"}").andExpect(status().isOk());
        mvc.perform(get("/api/columns"))
                .andExpect(jsonPath("$[?(@.id == " + col.getId() + ")].sortMode", contains("DUE_DATE")));
    }

    @Test
    void 三つの値のどれにも変えられ_手動にも戻せる() throws Exception {
        for (SortMode mode : new SortMode[] {SortMode.PRIORITY, SortMode.DUE_DATE, SortMode.MANUAL}) {
            patchColumn(col.getId(), "{\"sortMode\":\"" + mode + "\"}")
                    .andExpect(status().isOk())
                    .andExpect(jsonPath("$.sortMode").value(mode.name()));
        }
    }

    @Test
    void ほかの列の選択は_変わらない() throws Exception {
        patchColumn(col.getId(), "{\"sortMode\":\"PRIORITY\"}").andExpect(status().isOk());
        mvc.perform(get("/api/columns"))
                .andExpect(jsonPath("$[?(@.id == " + other.getId() + ")].sortMode", contains("MANUAL")));
    }

    @Test
    void 並び順の選択を変えても_カードの手動の並び順は変わらない() throws Exception {
        // 手動の並び(position): A(0), B(1), C(2)。優先度は、A=低、B=高、C=中(優先度順なら B, C, A)
        Task a = task("A", Priority.LOW, 0);
        Task b = task("B", Priority.HIGH, 1);
        Task c = task("C", Priority.MEDIUM, 2);

        patchColumn(col.getId(), "{\"sortMode\":\"PRIORITY\"}").andExpect(status().isOk());

        List<Task> after = taskRepository.findByColumnIdOrderByPositionAscIdAsc(col.getId());
        assertEquals(List.of(a.getId(), b.getId(), c.getId()), after.stream().map(Task::getId).toList());
        assertEquals(List.of(0, 1, 2), after.stream().map(Task::getPosition).toList());
    }

    private Task task(String title, Priority priority, int position) {
        Task t = new Task(title, col);
        t.setPriority(priorityLevelRepository.findByCode(priority).orElseThrow());
        t.setPosition(position);
        return taskRepository.saveAndFlush(t);
    }

    @Test
    void 存在しない列の更新は404() throws Exception {
        patchColumn(999999999L, "{\"sortMode\":\"PRIORITY\"}").andExpect(status().isNotFound());
    }

    @Test
    void 不正な入力は400で更新されない() throws Exception {
        patchColumn(col.getId(), "{\"sortMode\":\"XXX\"}").andExpect(status().isBadRequest());
        patchColumn(col.getId(), "{}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("sortMode"));
        patchColumn(col.getId(), "{\"sortMode\":null}").andExpect(status().isBadRequest());
        patchColumn(col.getId(), "これは JSON ではない").andExpect(status().isBadRequest());
        mvc.perform(get("/api/columns"))
                .andExpect(jsonPath("$[?(@.id == " + col.getId() + ")].sortMode", contains("MANUAL")));
    }

    // ---------- CHECK 制約(V6) ----------

    @Test
    void データベースは_決められた値以外を拒否する() {
        assertThrows(
                DataIntegrityViolationException.class,
                () -> jdbc.update("UPDATE board_column SET sort_mode = 'XXX' WHERE id = ?", col.getId()));
    }

    @Test
    void データベースは_決められた三つの値を受け付ける() {
        for (SortMode mode : SortMode.values()) {
            assertEquals(1, jdbc.update("UPDATE board_column SET sort_mode = ? WHERE id = ?", mode.name(), col.getId()));
        }
    }
}
