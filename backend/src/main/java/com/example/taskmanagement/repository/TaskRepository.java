package com.example.taskmanagement.repository;

import com.example.taskmanagement.entity.Task;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/** JpaSpecificationExecutor: 検索条件を、あるものだけ組み合わせて検索するために使う。 */
public interface TaskRepository extends JpaRepository<Task, Long>, JpaSpecificationExecutor<Task> {

    /** 指定した列のタスクを、並び順(同じなら ID 順)で返す。並べ替えで、位置を振り直すときに使う。 */
    List<Task> findByColumnIdOrderByPositionAscIdAsc(Long columnId);

    /** 指定した列の、並び順の最大値。カードがなければ、-1(最初のカードが 0 になる)。 */
    @Query("select coalesce(max(t.position), -1) from Task t where t.column.id = :columnId")
    int findMaxPosition(@Param("columnId") Long columnId);
}
