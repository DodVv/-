-- 问卦服务生产库（PostgreSQL）表结构，src/repo/pg.ts 的 init() 会幂等执行同一份 DDL。

CREATE TABLE IF NOT EXISTS divines (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL,
  question   TEXT NOT NULL,
  method     TEXT NOT NULL,
  input_data JSONB NOT NULL,
  chart      JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS divines_user_created ON divines (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS divine_interpretations (
  id             TEXT PRIMARY KEY,
  divine_hash    TEXT NOT NULL,
  model          TEXT NOT NULL,
  prompt_version TEXT NOT NULL,
  text           TEXT NOT NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (divine_hash, model, prompt_version)
);
