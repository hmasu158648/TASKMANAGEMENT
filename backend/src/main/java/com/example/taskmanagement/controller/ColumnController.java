package com.example.taskmanagement.controller;

import com.example.taskmanagement.dto.ColumnResponse;
import com.example.taskmanagement.dto.UpdateColumnRequest;
import com.example.taskmanagement.service.ColumnService;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/columns")
public class ColumnController {

    private final ColumnService columnService;

    public ColumnController(ColumnService columnService) {
        this.columnService = columnService;
    }

    /** 列の一覧。並び順(左から右)で返す。 */
    @GetMapping
    public List<ColumnResponse> list() {
        return columnService.list();
    }

    /**
     * 列の更新(F-42)。PATCH は、「一部だけを変える」メソッド。今は、並び順の選択(sortMode)だけ。
     * 見つからなければ 404、値が正しくなければ 400。
     */
    @PatchMapping("/{id}")
    public ColumnResponse update(@PathVariable Long id, @Valid @RequestBody UpdateColumnRequest request) {
        return columnService.update(id, request);
    }
}
