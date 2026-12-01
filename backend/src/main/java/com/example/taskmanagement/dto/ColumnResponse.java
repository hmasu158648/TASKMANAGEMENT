package com.example.taskmanagement.dto;

import com.example.taskmanagement.entity.BoardColumn;
import com.example.taskmanagement.entity.SortMode;

/**
 * API が返す列(エンティティをそのまま返さず、公開する項目だけを持つ)。
 * sortMode は、列ごとの並び順の選択(F-42)。MANUAL(手動)/ PRIORITY(優先度順)/ DUE_DATE(期限順)。
 */
public record ColumnResponse(Long id, String title, int position, SortMode sortMode) {

    public static ColumnResponse from(BoardColumn column) {
        return new ColumnResponse(column.getId(), column.getTitle(), column.getPosition(), column.getSortMode());
    }
}
