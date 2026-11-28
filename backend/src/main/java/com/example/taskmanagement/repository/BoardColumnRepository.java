package com.example.taskmanagement.repository;

import com.example.taskmanagement.entity.BoardColumn;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface BoardColumnRepository extends JpaRepository<BoardColumn, Long> {

    /** 列の並び順(左から右)。同じ位置のときは、ID 順。 */
    List<BoardColumn> findAllByOrderByPositionAscIdAsc();
}
