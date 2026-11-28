package com.example.taskmanagement.service;

import com.example.taskmanagement.dto.ColumnResponse;
import com.example.taskmanagement.repository.BoardColumnRepository;
import java.util.List;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional(readOnly = true)
public class ColumnService {

    private final BoardColumnRepository columnRepository;

    public ColumnService(BoardColumnRepository columnRepository) {
        this.columnRepository = columnRepository;
    }

    /** 列の一覧を、並び順(左から右)で返す。 */
    public List<ColumnResponse> list() {
        return columnRepository.findAllByOrderByPositionAscIdAsc().stream()
                .map(ColumnResponse::from)
                .toList();
    }
}
