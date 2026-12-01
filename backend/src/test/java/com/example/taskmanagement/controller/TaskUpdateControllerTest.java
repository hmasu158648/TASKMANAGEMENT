package com.example.taskmanagement.controller;

import static org.hamcrest.Matchers.contains;
import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.taskmanagement.entity.BoardColumn;
import com.example.taskmanagement.entity.Priority;
import com.example.taskmanagement.entity.Task;
import com.example.taskmanagement.repository.BoardColumnRepository;
import com.example.taskmanagement.repository.PriorityLevelRepository;
import com.example.taskmanagement.repository.TaskRepository;
import java.time.LocalDate;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.dao.DataAccessException;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * タスクの更新 API(PUT /api/tasks/{id}、PATCH /api/tasks/{id}/move)のテスト。
 * 実際の PostgreSQL を使い、テストごとに取り消す(TaskControllerTest と同じ方式)。
 *
 * 並び順の UNIQUE 制約は、遅延チェック(トランザクションの最後に調べる)。テストは、最後に取り消すので、
 * そのままでは、チェックが走らない。そこで、確認のとき、SET CONSTRAINTS ALL IMMEDIATE で、その場でチェックさせる。
 */
@SpringBootTest(properties = "spring.flyway.ignore-migration-patterns=repeatable:missing")
@AutoConfigureMockMvc
@Transactional
class TaskUpdateControllerTest {

    @Autowired MockMvc mvc;
    @Autowired TaskRepository taskRepository;
    @Autowired BoardColumnRepository columnRepository;
    @Autowired PriorityLevelRepository priorityLevelRepository;
    @Autowired JdbcTemplate jdbc;

    BoardColumn colA;
    BoardColumn colB;
    BoardColumn colEmpty;
    Task a0;
    Task a1;
    Task a2;
    Task b0;
    Task b1;

    @BeforeEach
    void setUp() {
        // 既存の列(位置 0〜2)や、ほかのテスト(1000、2000)と、重ならない位置に置く
        colA = columnRepository.save(new BoardColumn("[upd]列A", 3000));
        colB = columnRepository.save(new BoardColumn("[upd]列B", 3001));
        colEmpty = columnRepository.save(new BoardColumn("[upd]空の列", 3002));
        a0 = task("A0", colA, 0);
        a1 = task("A1", colA, 1);
        a2 = task("A2", colA, 2);
        b0 = task("B0", colB, 0);
        b1 = task("B1", colB, 1);
    }

    private Task task(String title, BoardColumn column, int position) {
        Task t = new Task(title, column);
        t.setDescription(title + "の説明");
        t.setPriority(priorityLevelRepository.findByCode(Priority.MEDIUM).orElseThrow());
        t.setDueDate(LocalDate.of(2030, 1, 1));
        t.setPosition(position);
        return taskRepository.saveAndFlush(t);
    }

    private ResultActions putTask(Task task, String json) throws Exception {
        return mvc.perform(put("/api/tasks/{id}", task.getId()).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private ResultActions moveTask(Long id, BoardColumn column, int position) throws Exception {
        return moveTask(id, "{\"columnId\":" + column.getId() + ",\"position\":" + position + "}");
    }

    private ResultActions moveTask(Long id, String json) throws Exception {
        return mvc.perform(patch("/api/tasks/{id}/move", id).contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private String body(String title, String extra, BoardColumn column) {
        return "{\"title\":\"" + title + "\",\"priority\":\"MEDIUM\",\"columnId\":" + column.getId() + extra + "}";
    }

    /** 遅延チェックの UNIQUE 制約を、その場で調べさせる(重複があれば、例外になる)。 */
    private void assertPositionsAreUnique() {
        assertDoesNotThrow(() -> jdbc.execute("SET CONSTRAINTS ALL IMMEDIATE"));
    }

    /** 列の中のタイトルが、並び順どおりで、position が 0 から連続していること。 */
    private void assertColumn(BoardColumn column, String... titles) throws Exception {
        assertPositionsAreUnique();
        mvc.perform(get("/api/tasks").param("columnId", column.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].title", contains((Object[]) titles)))
                .andExpect(jsonPath("$[*].position", contains(java.util.stream.IntStream.range(0, titles.length)
                        .boxed()
                        .toArray())));
    }

    // ---------- PUT(内容の更新) ----------

    @Test
    void 内容を丸ごと更新できる() throws Exception {
        putTask(a1, "{\"title\":\"新しいタイトル\",\"description\":\"新しい説明\",\"priority\":\"LOW\","
                        + "\"dueDate\":\"2031-02-03\",\"columnId\":" + colA.getId() + "}")
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(a1.getId()))
                .andExpect(jsonPath("$.title").value("新しいタイトル"))
                .andExpect(jsonPath("$.description").value("新しい説明"))
                .andExpect(jsonPath("$.priority").value("LOW"))
                .andExpect(jsonPath("$.dueDate").value("2031-02-03"))
                .andExpect(jsonPath("$.columnId").value(colA.getId()))
                .andExpect(jsonPath("$.position").value(1));
        // 取得し直しても、同じ内容(データベースに入っている)
        mvc.perform(get("/api/tasks/{id}", a1.getId()))
                .andExpect(jsonPath("$.title").value("新しいタイトル"))
                .andExpect(jsonPath("$.priority").value("LOW"))
                .andExpect(jsonPath("$.dueDate").value("2031-02-03"));
    }

    @Test
    void 説明と期限を省略すると空になる() throws Exception {
        putTask(a0, body("空にする", "", colA))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.description").doesNotExist())
                .andExpect(jsonPath("$.dueDate").doesNotExist());
    }

    @Test
    void タイトルの前後の空白は取り除かれる() throws Exception {
        putTask(a0, body("  余白あり  ", "", colA)).andExpect(jsonPath("$.title").value("余白あり"));
    }

    @Test
    void 列を変えると移動先の末尾に入り元の列は詰まる() throws Exception {
        putTask(a0, body("A0", "", colB))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.columnId").value(colB.getId()))
                .andExpect(jsonPath("$.columnTitle").value("[upd]列B"))
                .andExpect(jsonPath("$.position").value(2));
        assertColumn(colA, "A1", "A2");
        assertColumn(colB, "B0", "B1", "A0");
    }

    @Test
    void 列を変えない更新では並び順は変わらない() throws Exception {
        putTask(a1, body("A1 改", "", colA)).andExpect(jsonPath("$.position").value(1));
        assertColumn(colA, "A0", "A1 改", "A2");
    }

    @Test
    void 存在しないタスクの更新は404() throws Exception {
        mvc.perform(put("/api/tasks/{id}", 999999999L)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(body("なし", "", colA)))
                .andExpect(status().isNotFound());
    }

    @Test
    void 不正な入力は400で更新されない() throws Exception {
        // タイトルが空・空白だけ・101 文字
        putTask(a0, body("", "", colA)).andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("title"));
        putTask(a0, body("   ", "", colA)).andExpect(status().isBadRequest());
        putTask(a0, body("あ".repeat(101), "", colA)).andExpect(status().isBadRequest());
        // 説明が 2001 文字
        putTask(a0, body("説明が長い", ",\"description\":\"" + "あ".repeat(2001) + "\"", colA))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("description"));
        // 優先度・列がない
        putTask(a0, "{\"title\":\"優先度なし\",\"columnId\":" + colA.getId() + "}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("priority"));
        putTask(a0, "{\"title\":\"列なし\",\"priority\":\"HIGH\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("columnId"));
        // 存在しない列、不正な優先度・日付
        putTask(a0, "{\"title\":\"列が違う\",\"priority\":\"HIGH\",\"columnId\":999999999}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("columnId"));
        putTask(a0, body("優先度が違う", "", colA).replace("MEDIUM", "XXX")).andExpect(status().isBadRequest());
        putTask(a0, body("日付が違う", ",\"dueDate\":\"来週\"", colA)).andExpect(status().isBadRequest());
        // どれも、保存されていない
        mvc.perform(get("/api/tasks/{id}", a0.getId())).andExpect(jsonPath("$.title").value("A0"));
    }

    // ---------- PATCH(移動・並べ替え) ----------

    @Test
    void 同じ列で先頭を末尾へ移動できる() throws Exception {
        moveTask(a0.getId(), colA, 2)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.id").value(a0.getId()))
                .andExpect(jsonPath("$.position").value(2));
        assertColumn(colA, "A1", "A2", "A0");
    }

    @Test
    void 同じ列で末尾を先頭へ移動できる() throws Exception {
        moveTask(a2.getId(), colA, 0).andExpect(status().isOk());
        assertColumn(colA, "A2", "A0", "A1");
    }

    @Test
    void 同じ列で中ほどへ移動できる() throws Exception {
        moveTask(a0.getId(), colA, 1).andExpect(status().isOk());
        assertColumn(colA, "A1", "A0", "A2");
    }

    @Test
    void 同じ位置への移動では何も変わらない() throws Exception {
        moveTask(a1.getId(), colA, 1).andExpect(status().isOk());
        assertColumn(colA, "A0", "A1", "A2");
    }

    @Test
    void 別の列の途中に移動すると元の列は詰まる() throws Exception {
        moveTask(a1.getId(), colB, 1)
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.columnId").value(colB.getId()))
                .andExpect(jsonPath("$.columnTitle").value("[upd]列B"))
                .andExpect(jsonPath("$.position").value(1));
        assertColumn(colA, "A0", "A2");
        assertColumn(colB, "B0", "A1", "B1");
    }

    @Test
    void 別の列の先頭と末尾に移動できる() throws Exception {
        moveTask(a0.getId(), colB, 0).andExpect(status().isOk());
        moveTask(a2.getId(), colB, 99).andExpect(status().isOk()); // 範囲外は末尾
        assertColumn(colA, "A1");
        assertColumn(colB, "A0", "B0", "B1", "A2");
    }

    @Test
    void 空の列に移動できる() throws Exception {
        moveTask(b0.getId(), colEmpty, 0).andExpect(status().isOk()).andExpect(jsonPath("$.position").value(0));
        assertColumn(colEmpty, "B0");
        assertColumn(colB, "B1");
    }

    @Test
    void 範囲外の位置は末尾になる() throws Exception {
        moveTask(a0.getId(), colA, 100).andExpect(status().isOk()).andExpect(jsonPath("$.position").value(2));
        assertColumn(colA, "A1", "A2", "A0");
    }

    @Test
    void 移動の内容以外は変わらない() throws Exception {
        moveTask(a0.getId(), colB, 0)
                .andExpect(jsonPath("$.title").value("A0"))
                .andExpect(jsonPath("$.description").value("A0の説明"))
                .andExpect(jsonPath("$.priority").value("MEDIUM"))
                .andExpect(jsonPath("$.dueDate").value("2030-01-01"));
    }

    @Test
    void 存在しないタスクの移動は404() throws Exception {
        moveTask(999999999L, colA, 0).andExpect(status().isNotFound());
    }

    @Test
    void 移動の不正な入力は400() throws Exception {
        moveTask(a0.getId(), "{\"columnId\":999999999,\"position\":0}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("columnId"));
        moveTask(a0.getId(), "{\"columnId\":" + colA.getId() + ",\"position\":-1}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("position"));
        moveTask(a0.getId(), "{\"columnId\":" + colA.getId() + "}").andExpect(status().isBadRequest());
        moveTask(a0.getId(), "{\"position\":0}").andExpect(status().isBadRequest());
        moveTask(a0.getId(), "{\"columnId\":" + colA.getId() + ",\"position\":\"先頭\"}")
                .andExpect(status().isBadRequest());
        assertColumn(colA, "A0", "A1", "A2");
    }

    // ---------- 並び順の UNIQUE 制約(V5) ----------

    @Test
    void 同じ列で位置が重複すると_最後のチェックで拒否される() throws Exception {
        // 重複した位置を保存しても、その場では、エラーにならない(遅延チェック)
        task("重複", colA, 0);
        // チェックを、その場で行わせると、重複が見つかり、拒否される
        assertThrows(DataAccessException.class, () -> jdbc.execute("SET CONSTRAINTS ALL IMMEDIATE"));
    }

    @Test
    void 別の列なら_同じ位置でもよい() {
        task("別の列の 0 番", colEmpty, 0);
        assertPositionsAreUnique();
    }
}
