-- 生产库（PostgreSQL）表结构。src/repo/pg.ts 的 init() 会幂等执行同一份 DDL；
-- 这份文件用于人工建库、审阅与迁移记录。
-- 开发环境默认用 sqlite（src/repo/sqlite.ts），表结构语义与本文一致。

CREATE TABLE IF NOT EXISTS charts (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL,
  name        TEXT,
  birth_input JSONB NOT NULL,
  chart       JSONB NOT NULL,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS charts_user_created ON charts (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS interpretations (
  id             TEXT PRIMARY KEY,
  chart_hash     TEXT NOT NULL,
  topic          TEXT NOT NULL,
  model          TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  text           TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (chart_hash, topic, model, prompt_version)
);
