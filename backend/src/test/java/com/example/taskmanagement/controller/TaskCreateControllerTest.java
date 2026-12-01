package com.example.taskmanagement.controller;

import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.hasItem;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.taskmanagement.entity.BoardColumn;
import com.example.taskmanagement.repository.BoardColumnRepository;
import com.example.taskmanagement.repository.TaskRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.transaction.annotation.Transactional;

/**
 * タスクの登録 API(POST /api/tasks)のテスト。実際の PostgreSQL を使い、テストごとに取り消す。
 * (TaskControllerTest と同じ方式。繰り返し型マイグレーションの設定の理由は、そちらを参照)
 */
@SpringBootTest(properties = "spring.flyway.ignore-migration-patterns=repeatable:missing")
@AutoConfigureMockMvc
@Transactional
class TaskCreateControllerTest {

    @Autowired MockMvc mvc;
    @Autowired TaskRepository taskRepository;
    @Autowired BoardColumnRepository columnRepository;

    BoardColumn column;

    @BeforeEach
    void setUp() {
        // 既存の列と重ならないよう、後ろに置く
        column = columnRepository.save(new BoardColumn("[test]登録用の列", 2000));
    }

    private ResultActions postTask(String json) throws Exception {
        return mvc.perform(post("/api/tasks").contentType(MediaType.APPLICATION_JSON).content(json));
    }

    private String body(String title, String extra) {
        return "{\"title\":\"" + title + "\",\"columnId\":" + column.getId() + extra + "}";
    }

    @Test
    void 登録すると201と登録した内容が返る() throws Exception {
        postTask(body("資料を作る", ",\"description\":\"3 ページ\",\"priority\":\"HIGH\",\"dueDate\":\"2030-05-01\""))
                .andExpect(status().isCreated())
                .andExpect(header().string("Location", containsString("/api/tasks/")))
                .andExpect(jsonPath("$.id").exists())
                .andExpect(jsonPath("$.title").value("資料を作る"))
                .andExpect(jsonPath("$.description").value("3 ページ"))
                .andExpect(jsonPath("$.priority").value("HIGH"))
                .andExpect(jsonPath("$.columnId").value(column.getId()))
                .andExpect(jsonPath("$.columnTitle").value("[test]登録用の列"))
                .andExpect(jsonPath("$.position").value(0))
                .andExpect(jsonPath("$.dueDate").value("2030-05-01"))
                .andExpect(jsonPath("$.createdAt").exists());
    }

    @Test
    void 登録したタスクは詳細と一覧で取得できる() throws Exception {
        long before = taskRepository.count();
        postTask(body("保存の確認", ""));
        assertEquals(before + 1, taskRepository.count());
        mvc.perform(get("/api/tasks").param("columnId", column.getId().toString()))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].title", hasItem("保存の確認")));
    }

    @Test
    void 優先度を省略すると中になり説明と期限は空になる() throws Exception {
        postTask(body("省略", ""))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.priority").value("MEDIUM"))
                .andExpect(jsonPath("$.description").doesNotExist())
                .andExpect(jsonPath("$.dueDate").doesNotExist());
    }

    @Test
    void 列の末尾に追加される() throws Exception {
        postTask(body("1 件目", "")).andExpect(jsonPath("$.position").value(0));
        postTask(body("2 件目", "")).andExpect(jsonPath("$.position").value(1));
        postTask(body("3 件目", "")).andExpect(jsonPath("$.position").value(2));
    }

    @Test
    void タイトルの前後の空白は取り除かれる() throws Exception {
        postTask(body("  余白あり  ", "")).andExpect(jsonPath("$.title").value("余白あり"));
    }

    @Test
    void タイトルが空だと400で保存されない() throws Exception {
        long before = taskRepository.count();
        postTask(body("", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("title"));
        assertEquals(before, taskRepository.count());
    }

    @Test
    void タイトルが空白だけでも400() throws Exception {
        postTask(body("   ", "")).andExpect(status().isBadRequest());
    }

    @Test
    void タイトルが100文字を超えると400() throws Exception {
        postTask(body("あ".repeat(101), "")).andExpect(status().isBadRequest());
        postTask(body("あ".repeat(100), "")).andExpect(status().isCreated());
    }

    @Test
    void 説明が2000文字を超えると400() throws Exception {
        postTask(body("長い説明", ",\"description\":\"" + "あ".repeat(2001) + "\""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("description"));
    }

    @Test
    void 列の指定がないと400() throws Exception {
        postTask("{\"title\":\"列なし\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("columnId"));
    }

    @Test
    void 存在しない列は400() throws Exception {
        postTask("{\"title\":\"列が違う\",\"columnId\":999999999}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[0].field").value("columnId"));
    }

    @Test
    void 不正な優先度や日付は400() throws Exception {
        postTask(body("優先度が違う", ",\"priority\":\"XXX\"")).andExpect(status().isBadRequest());
        postTask(body("日付が違う", ",\"dueDate\":\"来週\"")).andExpect(status().isBadRequest());
    }

    @Test
    void JSONでない本文は400() throws Exception {
        postTask("これは JSON ではない").andExpect(status().isBadRequest());
    }
}
