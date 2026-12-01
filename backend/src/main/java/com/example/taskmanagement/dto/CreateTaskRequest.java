package com.example.taskmanagement.dto;

import com.example.taskmanagement.entity.Priority;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;

/**
 * タスクの登録で、画面から受け取る内容(POST /api/tasks の本文)。
 * 入力チェックは、Bean Validation(@NotBlank など)で行う。違反すると、400 になる(F-04)。
 */
public record CreateTaskRequest(
        @NotBlank(message = "タイトルを入力してください")
        @Size(max = 100, message = "タイトルは 100 文字以内で入力してください")
        String title,

        @Size(max = 2000, message = "説明は 2000 文字以内で入力してください")
        String description,

        /** 省略したときは、MEDIUM(中)にする。 */
        Priority priority,

        /** 期限日(2026-12-31 の形式)。省略できる。 */
        LocalDate dueDate,

        /** 追加する列の ID。 */
        @NotNull(message = "列を指定してください")
        Long columnId) {
}
