package com.example.taskmanagement.config;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.options;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.HttpHeaders;
import org.springframework.test.web.servlet.MockMvc;

/**
 * CORS 設定のテスト。実際の PostgreSQL を使う(TaskControllerTest と同じ方式)。
 * データは変更しない(読み取りだけ)。
 */
@SpringBootTest(properties = "spring.flyway.ignore-migration-patterns=repeatable:missing")
@AutoConfigureMockMvc
class CorsConfigTest {

    private static final String ALLOWED = "http://localhost:5173";
    private static final String NOT_ALLOWED = "http://evil.example.com";

    @Autowired MockMvc mvc;

    @Test
    void 許可したオリジンの_GET_には許可のヘッダーが付く() throws Exception {
        mvc.perform(get("/api/tasks").header(HttpHeaders.ORIGIN, ALLOWED))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ALLOWED));
    }

    @Test
    void 許可していないオリジンは拒否される() throws Exception {
        mvc.perform(get("/api/tasks").header(HttpHeaders.ORIGIN, NOT_ALLOWED))
                .andExpect(status().isForbidden())
                .andExpect(header().doesNotExist(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN));
    }

    @Test
    void 事前確認_OPTIONS_で_GET_は許可される() throws Exception {
        mvc.perform(options("/api/tasks")
                        .header(HttpHeaders.ORIGIN, ALLOWED)
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "GET"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ALLOWED));
    }

    @Test
    void 事前確認_OPTIONS_で_POST_は許可される() throws Exception {
        mvc.perform(options("/api/tasks")
                        .header(HttpHeaders.ORIGIN, ALLOWED)
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "POST")
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "content-type"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ALLOWED));
    }

    @Test
    void 事前確認_OPTIONS_で_PUT_と_PATCH_は許可される() throws Exception {
        for (String method : new String[] {"PUT", "PATCH"}) {
            mvc.perform(options("/api/tasks/1")
                            .header(HttpHeaders.ORIGIN, ALLOWED)
                            .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, method)
                            .header(HttpHeaders.ACCESS_CONTROL_REQUEST_HEADERS, "content-type"))
                    .andExpect(status().isOk())
                    .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ALLOWED));
        }
    }

    @Test
    void 事前確認_OPTIONS_で_DELETE_は許可される() throws Exception {
        mvc.perform(options("/api/tasks/1")
                        .header(HttpHeaders.ORIGIN, ALLOWED)
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "DELETE"))
                .andExpect(status().isOk())
                .andExpect(header().string(HttpHeaders.ACCESS_CONTROL_ALLOW_ORIGIN, ALLOWED));
    }

    @Test
    void 事前確認_OPTIONS_で_許可していないメソッド_TRACE_は許可されない() throws Exception {
        mvc.perform(options("/api/tasks/1")
                        .header(HttpHeaders.ORIGIN, ALLOWED)
                        .header(HttpHeaders.ACCESS_CONTROL_REQUEST_METHOD, "TRACE"))
                .andExpect(status().isForbidden());
    }
}
