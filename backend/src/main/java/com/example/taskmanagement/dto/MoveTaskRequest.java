package com.example.taskmanagement.dto;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

/**
 * タスクの移動(並べ替え)で、受け取る内容(PATCH /api/tasks/{id}/move の本文)。
 * 「どの列の、何番目に入れるか」を指定する。同じ列の中での並び替えにも、別の列への移動にも使う。
 */
public record MoveTaskRequest(
        /** 移動先の列の ID。 */
        @NotNull(message = "列を指定してください")
        Long columnId,

        /**
         * 移動先の列の中で、入る位置(0 が先頭)。列のカード数より大きいときは、末尾に入る。
         * 動かすタスク自身を除いた並びの中での位置。
         */
        @NotNull(message = "位置を指定してください")
        @Min(value = 0, message = "位置は 0 以上で指定してください")
        Integer position) {
}
