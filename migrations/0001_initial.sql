CREATE TABLE users (
    id INTEGER PRIMARY KEY,
    name TEXT NOT NULL,
    name_key TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    password_salt TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'user',
    banned INTEGER NOT NULL DEFAULT 0,
    posts INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL
);

CREATE TABLE sessions (
    token_hash TEXT PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users (id),
    expires INTEGER NOT NULL
);

CREATE INDEX sessions_user ON sessions (user_id);

CREATE TABLE attempts (
    kind TEXT NOT NULL,
    key TEXT NOT NULL,
    at INTEGER NOT NULL
);

CREATE INDEX attempts_lookup ON attempts (kind, key, at);

CREATE TABLE forums (
    id INTEGER PRIMARY KEY,
    position INTEGER NOT NULL,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    threads INTEGER NOT NULL DEFAULT 0,
    posts INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE threads (
    id INTEGER PRIMARY KEY,
    forum_id INTEGER NOT NULL REFERENCES forums (id),
    user_id INTEGER NOT NULL REFERENCES users (id),
    title TEXT NOT NULL,
    replies INTEGER NOT NULL DEFAULT 0,
    views INTEGER NOT NULL DEFAULT 0,
    locked INTEGER NOT NULL DEFAULT 0,
    pinned INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL,
    last_post_at INTEGER NOT NULL,
    last_post_user_id INTEGER NOT NULL REFERENCES users (id)
);

CREATE INDEX threads_listing ON threads (forum_id, pinned DESC, last_post_at DESC);
CREATE INDEX threads_recent ON threads (forum_id, last_post_at DESC);

CREATE TABLE posts (
    id INTEGER PRIMARY KEY,
    thread_id INTEGER NOT NULL REFERENCES threads (id),
    user_id INTEGER NOT NULL REFERENCES users (id),
    body TEXT NOT NULL,
    created INTEGER NOT NULL
);

CREATE INDEX posts_thread ON posts (thread_id, id);
CREATE INDEX posts_user ON posts (user_id);

CREATE TABLE servers (
    id INTEGER PRIMARY KEY,
    token_hash TEXT NOT NULL UNIQUE,
    address TEXT NOT NULL,
    port INTEGER NOT NULL,
    web_host TEXT,
    web_port INTEGER,
    name TEXT NOT NULL,
    players INTEGER NOT NULL,
    max_players INTEGER NOT NULL,
    hidden INTEGER NOT NULL DEFAULT 0,
    created INTEGER NOT NULL,
    updated INTEGER NOT NULL
);

CREATE INDEX servers_updated ON servers (updated);
CREATE INDEX servers_address ON servers (address);

INSERT INTO forums (id, position, name, description) VALUES
    (1, 1, 'General', 'Anything about OpenRBX.'),
    (2, 2, 'Help', 'Stuck on something? Ask here.'),
    (3, 3, 'Servers', 'Show off your server or find one to play on.'),
    (4, 4, 'Development', 'Working on the port or the decompilation.');
