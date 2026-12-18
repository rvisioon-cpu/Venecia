CREATE TABLE IF NOT EXISTS tour_visits (
    id TEXT PRIMARY KEY NOT NULL,
    tour_key TEXT NOT NULL,
    opened_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS tour_visits_opened_at_idx ON tour_visits (opened_at);
