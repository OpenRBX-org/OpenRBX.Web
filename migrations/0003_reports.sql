CREATE TABLE reports (
    id INTEGER PRIMARY KEY,
    server_id INTEGER NOT NULL,
    server_name TEXT NOT NULL,
    comment TEXT NOT NULL,
    messages TEXT NOT NULL,
    created INTEGER NOT NULL
);

CREATE INDEX reports_created ON reports (created);
