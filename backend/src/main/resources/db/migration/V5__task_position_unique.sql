-- 同じ列の中で、タスクの並び順(position)が重複しないよう、DB で守る。
-- ドラッグ&ドロップでの並べ替え(F-20、F-21)に備える。

-- 1. UNIQUE を付ける前に、既存データの position を、列ごとに 0 から振り直す(重複・欠番の掃除)。
--    順番は変えない(今の position の順。同じなら id の順)。
UPDATE task t
SET position = r.new_position
FROM (
    SELECT id,
           row_number() OVER (PARTITION BY column_id ORDER BY position, id) - 1 AS new_position
    FROM task
) r
WHERE t.id = r.id;

-- 2. UNIQUE 制約を付ける。
--    DEFERRABLE INITIALLY DEFERRED: 重複のチェックを、トランザクションの最後まで先送りする。
--    並べ替えの途中で、一時的に重複しても、最後に重複がなければ成功する。残っていれば、全体が取り消される。
ALTER TABLE task
    ADD CONSTRAINT uq_task_column_position UNIQUE (column_id, position) DEFERRABLE INITIALLY DEFERRED;

-- 3. UNIQUE 制約が、同じ(column_id, position)の索引を自動で作るため、V2・V3 の索引は不要になる。
DROP INDEX idx_task_column_position;
