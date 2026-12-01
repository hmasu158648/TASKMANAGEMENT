package com.example.taskmanagement.controller;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasItems;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.taskmanagement.entity.BoardColumn;
import com.example.taskmanagement.repository.BoardColumnRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.transaction.annotation.Transactional;

/**
 * 列の一覧 API のテスト。実際の PostgreSQL を使い、テストごとに取り消す(TaskControllerTest と同じ方式)。
 * 初期の列(未着手・進行中・完了)が入っていても結果が変わらないよう、タイトルの先頭の「[test]」で絞る。
 */
@SpringBootTest(properties = "spring.flyway.ignore-migration-patterns=repeatable:missing")
@AutoConfigureMockMvc
@Transactional
class ColumnControllerTest {

    private static final String MARK = "[test]";

    @Autowired MockMvc mvc;
    @Autowired BoardColumnRepository columnRepository;

    @Test
    void 列は並び順で返り_カードのない列も含まれる() throws Exception {
        // 保存の順番と、並び順(position)を、わざと変える。カードは、1 枚も作らない。
        columnRepository.save(new BoardColumn(MARK + "右", 1002));
        columnRepository.save(new BoardColumn(MARK + "左", 1000));
        columnRepository.save(new BoardColumn(MARK + "中", 1001));

        mvc.perform(get("/api/columns"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.title =~ /\\[test\\].*/)].title",
                        contains("[test]左", "[test]中", "[test]右")));
    }

    @Test
    void レスポンスに_id_title_position_sortMode_が含まれ_sortMode_の初期値は手動() throws Exception {
        BoardColumn saved = columnRepository.save(new BoardColumn(MARK + "列", 1000));

        mvc.perform(get("/api/columns"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[?(@.id == " + saved.getId() + ")].title", contains("[test]列")))
                .andExpect(jsonPath("$[?(@.id == " + saved.getId() + ")].position", contains(1000)))
                .andExpect(jsonPath("$[?(@.id == " + saved.getId() + ")].sortMode", contains("MANUAL")));
    }

    @Test
    void 初期の列が並び順で含まれる() throws Exception {
        mvc.perform(get("/api/columns"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[*].title", hasItems("未着手", "進行中", "完了")));
    }
}
