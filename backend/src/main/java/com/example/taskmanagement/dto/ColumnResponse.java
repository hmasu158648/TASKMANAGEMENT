package com.example.taskmanagement.dto;

import com.example.taskmanagement.entity.BoardColumn;

/** API が返す列(エンティティをそのまま返さず、公開する項目だけを持つ)。 */
public record ColumnResponse(Long id, String title, int position) {

    public static ColumnResponse from(BoardColumn column) {
        return new ColumnResponse(column.getId(), column.getTitle(), column.getPosition());
    }
}
