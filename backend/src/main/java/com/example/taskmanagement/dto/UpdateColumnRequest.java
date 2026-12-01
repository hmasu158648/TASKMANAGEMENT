package com.example.taskmanagement.dto;

import com.example.taskmanagement.entity.SortMode;
import jakarta.validation.constraints.NotNull;

/**
 * 列の更新で、受け取る内容(PATCH /api/columns/{id} の本文)。
 * 今は、列ごとの並び順の選択(sortMode。F-42)だけ。列名の変更(F-12)を作るときに、項目を足す。
 */
public record UpdateColumnRequest(
        /** MANUAL(手動)/ PRIORITY(優先度順)/ DUE_DATE(期限順)。 */
        @NotNull(message = "並び順を指定してください")
        SortMode sortMode) {
}
