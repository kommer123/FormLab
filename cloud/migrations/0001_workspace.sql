CREATE TABLE fl_workspace (
  owner_id TEXT NOT NULL, seq INTEGER NOT NULL, part INTEGER NOT NULL, parts INTEGER NOT NULL,
  kind TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT NOT NULL,
  CHECK (part>=0 AND parts>part AND seq>0),
  PRIMARY KEY (owner_id, seq, part)
);
