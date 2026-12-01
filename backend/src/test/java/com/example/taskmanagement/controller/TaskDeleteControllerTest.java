package com.example.taskmanagement.controller;

import static org.hamcrest.Matchers.contains;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.taskmanagement.entity.BoardColumn;
import com.example.taskmanagement.entity.Priority;
import com.example.taskmanagement.entity.Task;
import com.example.taskmanagement.repository.BoardColumnRepository;
import com.example.taskmanagement.repository.PriorityLevelRepository;
import com.example.taskmanagement.repository.TaskRepository;
import java.util.stream.IntStream;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/**
 * タスクの削除 API(DELETE /api/tasks/{id})のテスト。物理削除なので、データベースから、行が消えていることを確認する。
 * 実際の PostgreSQL を使い、テストごとに取り消す(TaskUpdateControllerTest と同じ方式)。
 */
@SpringBootTest(properties = "spring.flyway.ignore-migration-patterns=repeatable:missing")
@AutoConfigureMockMvc
@Transactional
class TaskDeleteControllerTest {

    @Autowired MockMvc mvc;
    @Autowired TaskRepository taskRepository;
    @Autowired BoardColumnRepository columnRepository;
    @Autowired PriorityLevelRepository priorityLevelRepository;
    @Autowired JdbcTemplate jdbc;

    BoardColumn colA;
    BoardColumn colB;
    Task a0;
    Task a1;
    Task a2;
    Task b0;

    @BeforeEach
    void setUp() {
        // 既存の列や、ほかのテスト(1000、2000、3000)と、重ならない位置に置く
        colA = columnRepository.save(new BoardColumn("[del]列A", 4000));
        colB = columnRepository.save(new BoardColumn("[del]列B", 4001));
        a0 = task("A0", colA, 0);
        a1 = task("A1", colA, 1);
        a2 = task("A2", colA, 2);
        b0 = task("B0", colB, 0);
    }

    private Task task(String title, BoardColumn column, int position) {
        Task t = new Task(title, column);
        t.setPriority(priorityLevelRepository.findByCode(Priority.MEDIUM).orElseThrow());
        t.setPosition(position);
        return taskRepository.saveAndFlush(t);
    }

    /** データベースに、その ID の行が、何件あるか(直接、SQL で数える)。 */
    private int rowsInDatabase(Long id) {
        Integer count = jdbc.queryForObject("SELECT count(*) FROM task WHERE id = ?", Integer.class, id);
        return count == null ? 0 : count;
    }

    /** 列の中のタイトルが、並び順どおりで、position が 0 から連続していること(空の列は、空であること)。 */
    private void assertColumn(BoardColumn column, String... titles) throws Exception {
        // 並び順の UNIQUE 制約は、遅延チェック。その場でチェックさせる
        assertDoesNotThrow(() -> jdbc.execute("SET CONSTRAINTS ALL IMMEDIATE"));
        var result = mvc.perform(get("/api/tasks").param("columnId", column.getId().toString()))
                .andExpect(status().isOk());
        if (titles.length == 0) {
            // contains() は、空の指定を受け付けないため、空の列は、別に確認する
            result.andExpect(jsonPath("$").isEmpty());
            return;
        }
        result.andExpect(jsonPath("$[*].title", contains((Object[]) titles)))
                .andExpect(jsonPath("$[*].position", contains(IntStream.range(0, titles.length)
                        .boxed()
                        .toArray())));
    }

    @Test
    void 削除すると_204_で本文はなく_データベースから行が消える() throws Exception {
        assertEquals(1, rowsInDatabase(a1.getId()));

        mvc.perform(delete("/api/tasks/{id}", a1.getId()))
                .andExpect(status().isNoContent())
                .andExpect(content().string(""));

        assertEquals(0, rowsInDatabase(a1.getId())); // 物理削除: 行そのものが、無い
    }

    @Test
    void 削除したタスクは_詳細も一覧も_取得できない() throws Exception {
        mvc.perform(delete("/api/tasks/{id}", a1.getId())).andExpect(status().isNoContent());

        mvc.perform(get("/api/tasks/{id}", a1.getId())).andExpect(status().isNotFound());
        mvc.perform(get("/api/tasks"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + a1.getId() + ")]").isEmpty());
    }

    @Test
    void 真ん中を削除すると_同じ列の位置が_0_から詰め直される() throws Exception {
        mvc.perform(delete("/api/tasks/{id}", a1.getId())).andExpect(status().isNoContent());
        assertColumn(colA, "A0", "A2");
    }

    @Test
    void 先頭を削除しても_末尾を削除しても_位置は連続する() throws Exception {
        mvc.perform(delete("/api/tasks/{id}", a0.getId())).andExpect(status().isNoContent());
        assertColumn(colA, "A1", "A2");

        mvc.perform(delete("/api/tasks/{id}", a2.getId())).andExpect(status().isNoContent());
        assertColumn(colA, "A1");
    }

    @Test
    void 列の最後の一枚を削除すると_列は空になる() throws Exception {
        mvc.perform(delete("/api/tasks/{id}", b0.getId())).andExpect(status().isNoContent());
        assertColumn(colB);
        assertEquals(0, rowsInDatabase(b0.getId()));
    }

    @Test
    void ほかの列のタスクには_影響しない() throws Exception {
        mvc.perform(delete("/api/tasks/{id}", a0.getId())).andExpect(status().isNoContent());
        assertColumn(colB, "B0");
        assertEquals(1, rowsInDatabase(b0.getId()));
    }

    @Test
    void 存在しない_ID_は_404() throws Exception {
        mvc.perform(delete("/api/tasks/{id}", 999999999L)).andExpect(status().isNotFound());
    }

    @Test
    void 同じ_ID_を_2_回削除すると_2_回目は_404() throws Exception {
        mvc.perform(delete("/api/tasks/{id}", a1.getId())).andExpect(status().isNoContent());
        mvc.perform(delete("/api/tasks/{id}", a1.getId())).andExpect(status().isNotFound());
    }

    @Test
    void 数字でない_ID_は_400() throws Exception {
        mvc.perform(delete("/api/tasks/abc")).andExpect(status().isBadRequest());
    }

    @Test
    void 削除したあとに登録すると_列の末尾に入り_位置が重ならない() throws Exception {
        mvc.perform(delete("/api/tasks/{id}", a0.getId())).andExpect(status().isNoContent());
        mvc.perform(post("/api/tasks")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"title\":\"新規\",\"columnId\":" + colA.getId() + "}"))
                .andExpect(status().isCreated());
        assertColumn(colA, "A1", "A2", "新規");
    }
}
