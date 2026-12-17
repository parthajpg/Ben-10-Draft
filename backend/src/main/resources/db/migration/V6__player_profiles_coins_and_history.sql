CREATE TABLE player_profiles (
    id VARCHAR(64) PRIMARY KEY,
    display_name VARCHAR(40) NOT NULL,
    coins BIGINT NOT NULL DEFAULT 500,
    xp INT NOT NULL DEFAULT 0,
    matches_played INT NOT NULL DEFAULT 0,
    wins INT NOT NULL DEFAULT 0,
    losses INT NOT NULL DEFAULT 0,
    draws INT NOT NULL DEFAULT 0,
    current_streak INT NOT NULL DEFAULT 0,
    best_streak INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE coin_transactions (
    id UUID PRIMARY KEY,
    player_id VARCHAR(64) NOT NULL REFERENCES player_profiles(id) ON DELETE CASCADE,
    amount BIGINT NOT NULL,
    reason VARCHAR(120) NOT NULL,
    mode VARCHAR(32) NOT NULL,
    match_id VARCHAR(64),
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE match_history_entries (
    id UUID PRIMARY KEY,
    match_id VARCHAR(64) NOT NULL,
    mode VARCHAR(32) NOT NULL,
    room_code VARCHAR(16) NOT NULL,
    player1_name VARCHAR(64) NOT NULL,
    player2_name VARCHAR(64) NOT NULL,
    player1_points DOUBLE PRECISION NOT NULL DEFAULT 0,
    player2_points DOUBLE PRECISION NOT NULL DEFAULT 0,
    players_summary TEXT NOT NULL,
    winner_name VARCHAR(64),
    is_draw BOOLEAN NOT NULL DEFAULT FALSE,
    completed_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
