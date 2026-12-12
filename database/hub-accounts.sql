CREATE TABLE IF NOT EXISTS accounts (id TEXT PRIMARY KEY, created_at INTEGER NOT NULL, last_sign_in INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS account_sessions (id TEXT PRIMARY KEY, account_id TEXT NOT NULL, encrypted_identity TEXT NOT NULL, expires_at INTEGER NOT NULL, created_at INTEGER NOT NULL, FOREIGN KEY(account_id) REFERENCES accounts(id));
CREATE INDEX IF NOT EXISTS account_sessions_expiry ON account_sessions(expires_at);
