-- 優先度(高・中・低)を、専用テーブルにし、task が参照する形に変更する。
-- これまでは、task.priority に、文字(HIGH など)を直接入れていた。

CREATE TABLE priority (
    id         SMALLINT    PRIMARY KEY,
    code       VARCHAR(20) NOT NULL UNIQUE,   -- API で使う値(HIGH / MEDIUM / LOW)
    name       VARCHAR(20) NOT NULL UNIQUE,   -- 画面に表示する名前(高 / 中 / 低)
    sort_order INTEGER     NOT NULL UNIQUE    -- 優先度順の並び(小さいほど高い)
);

INSERT INTO priority (id, code, name, sort_order) VALUES
    (1, 'HIGH',   '高', 0),
    (2, 'MEDIUM', '中', 1),
    (3, 'LOW',    '低', 2);

-- task: 文字の priority を、priority への参照(priority_id)に置き換える。
-- 1. まず、NULL を許して列を追加する(既存のタスクがあるため)
ALTER TABLE task ADD COLUMN priority_id SMALLINT;

-- 2. 既存のタスクを、今の priority(文字)に合う優先度に結びつける
UPDATE task SET priority_id = (SELECT p.id FROM priority p WHERE p.code = task.priority);

-- 3. NOT NULL と、外部キー(存在しない優先度や、使用中の優先度の削除を、DB が拒否する)を付ける
ALTER TABLE task ALTER COLUMN priority_id SET NOT NULL;
ALTER TABLE task ADD CONSTRAINT fk_task_priority
    FOREIGN KEY (priority_id) REFERENCES priority (id) ON DELETE RESTRICT;

-- 4. 古い文字の列を削除し、参照の列に索引を付ける
ALTER TABLE task DROP COLUMN priority;
CREATE INDEX idx_task_priority_id ON task (priority_id);
