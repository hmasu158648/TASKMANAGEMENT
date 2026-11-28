package com.example.taskmanagement.controller;

import com.example.taskmanagement.dto.ColumnResponse;
import com.example.taskmanagement.service.ColumnService;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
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
}
