package com.example.taskmanagement.service;

import com.example.taskmanagement.dto.ColumnResponse;
import com.example.taskmanagement.dto.UpdateColumnRequest;
import com.example.taskmanagement.entity.BoardColumn;
import com.example.taskmanagement.repository.BoardColumnRepository;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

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

    /**
     * 列を更新する。今は、列ごとの並び順の選択(sortMode。F-42)だけ。
     * 選択は、表示の並び替えだけに使い、カードの手動の並び順(position)は、変えない。
     * 存在しない ID は 404。書き込むので、クラス全体の読み取り専用の設定を、上書きしている。
     */
    @Transactional
    public ColumnResponse update(Long id, UpdateColumnRequest request) {
        BoardColumn column = columnRepository
                .findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "列が見つかりません: id=" + id));
        column.setSortMode(request.sortMode());
        return ColumnResponse.from(columnRepository.saveAndFlush(column));
    }
}
