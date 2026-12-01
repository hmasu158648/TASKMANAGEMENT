package com.example.taskmanagement.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * 優先度のテーブル(priority)。高・中・低の 3 行が、マイグレーション(V4)で入る。
 * 名前は、列挙型 Priority との重複を避けるため PriorityLevel とする。
 */
@Entity
@Table(name = "priority")
public class PriorityLevel {

    @Id
    private Short id;

    /** API で使う値(HIGH / MEDIUM / LOW)。 */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20, unique = true)
    private Priority code;

    /** 画面に表示する名前(高 / 中 / 低)。 */
    @Column(nullable = false, length = 20, unique = true)
    private String name;

    /** 優先度順の並び(小さいほど高い)。 */
    @Column(name = "sort_order", nullable = false, unique = true)
    private int sortOrder;

    protected PriorityLevel() {
        // JPA 用
    }

    public Short getId() { return id; }

    public Priority getCode() { return code; }

    public String getName() { return name; }

    public int getSortOrder() { return sortOrder; }
}
