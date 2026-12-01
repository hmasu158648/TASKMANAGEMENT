package com.example.taskmanagement.repository;

import com.example.taskmanagement.entity.Priority;
import com.example.taskmanagement.entity.PriorityLevel;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface PriorityLevelRepository extends JpaRepository<PriorityLevel, Short> {

    /** API の値(HIGH / MEDIUM / LOW)から、優先度を探す。 */
    Optional<PriorityLevel> findByCode(Priority code);
}
