-- 列ごとの並び順の選択(sort_mode)に、取れる値の制限(CHECK 制約)を付ける(F-42)。
-- これまでは、アプリ(Java の SortMode)だけが、値を守っていた。DB でも、守る。
-- 既存の行は、すべて MANUAL(V3 の既定値)なので、そのまま追加できる。
ALTER TABLE board_column
    ADD CONSTRAINT chk_board_column_sort_mode CHECK (sort_mode IN ('MANUAL', 'PRIORITY', 'DUE_DATE'));
