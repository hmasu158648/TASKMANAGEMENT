package com.example.taskmanagement.dto;

import com.example.taskmanagement.entity.Priority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * タスクの更新で、画面から受け取る内容(PUT /api/tasks/{id} の本文)。
 * PUT は、「この内容で、丸ごと置き換える」方式。そのため、説明と期限も、毎回送る。
 * 説明・期限を null(または省略)で送ると、空になる。
 */
public record UpdateTaskRequest(
        @NotBlank(message = "タイトルを入力してください")
        @Size(max = 100, message = "タイトルは 100 文字以内で入力してください")
        String title,

        @Size(max = 2000, message = "説明は 2000 文字以内で入力してください")
        String description,

        @NotNull(message = "優先度を指定してください")
        Priority priority,

        /** 期限日(2026-12-31 の形式)。null なら、期限なし。 */
        LocalDate dueDate,

        /**
         * 所属する列(ステータス)。今の列から変わると、移動先の列の末尾に入る。
         * 変えないときは、今の列の ID を、そのまま送る。
         */
        @NotNull(message = "列を指定してください")
        Long columnId) {
}
