CREATE TABLE players (
    id UUID PRIMARY KEY,
    display_name VARCHAR(40) NOT NULL,
    session_token_hash VARCHAR(128) NOT NULL UNIQUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE aliens (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(80) NOT NULL UNIQUE,
    series VARCHAR(80) NOT NULL,
    rarity VARCHAR(20) NOT NULL,
    description TEXT NOT NULL,
    special_ability TEXT NOT NULL,
    strengths TEXT NOT NULL,
    weaknesses TEXT NOT NULL,
    active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

CREATE TABLE alien_stats (
    alien_id VARCHAR(64) PRIMARY KEY REFERENCES aliens(id) ON DELETE CASCADE,
    iq INT NOT NULL CHECK (iq BETWEEN 0 AND 100),
    strength INT NOT NULL CHECK (strength BETWEEN 0 AND 100),
    speed INT NOT NULL CHECK (speed BETWEEN 0 AND 100),
    durability INT NOT NULL CHECK (durability BETWEEN 0 AND 100),
    battle_iq INT NOT NULL CHECK (battle_iq BETWEEN 0 AND 100),
    special_ability_score INT NOT NULL CHECK (special_ability_score BETWEEN 0 AND 100)
);

CREATE TABLE alien_assets (
    id UUID PRIMARY KEY,
    alien_id VARCHAR(64) NOT NULL REFERENCES aliens(id) ON DELETE CASCADE,
    portrait_path VARCHAR(255) NOT NULL,
    battle_art_path VARCHAR(255) NOT NULL,
    source_url TEXT,
    original_filename VARCHAR(255),
    dimensions VARCHAR(40),
    download_status VARCHAR(40) NOT NULL DEFAULT 'PLACEHOLDER',
    license_info TEXT
);

CREATE TABLE rooms (
    id UUID PRIMARY KEY,
    room_code VARCHAR(16) NOT NULL UNIQUE,
    owner_player_id UUID REFERENCES players(id),
    status VARCHAR(32) NOT NULL,
    turn_timeout_seconds INT NOT NULL DEFAULT 30,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE TABLE matches (
    id UUID PRIMARY KEY,
    room_id UUID REFERENCES rooms(id),
    player1_id UUID REFERENCES players(id),
    player2_id UUID REFERENCES players(id),
    state VARCHAR(32) NOT NULL,
    winner_player_id UUID REFERENCES players(id),
    is_draw BOOLEAN NOT NULL DEFAULT FALSE,
    started_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE draft_pools (
    id UUID PRIMARY KEY,
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    alien_id VARCHAR(64) NOT NULL REFERENCES aliens(id),
    slot_index INT NOT NULL,
    UNIQUE (match_id, alien_id)
);

CREATE TABLE match_draft_selections (
    id UUID PRIMARY KEY,
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    player_id UUID NOT NULL REFERENCES players(id),
    alien_id VARCHAR(64) NOT NULL REFERENCES aliens(id),
    turn_number INT NOT NULL,
    auto_selected BOOLEAN NOT NULL DEFAULT FALSE,
    selected_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (match_id, alien_id)
);

CREATE TABLE match_placements (
    id UUID PRIMARY KEY,
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    player_id UUID NOT NULL REFERENCES players(id),
    alien_id VARCHAR(64) NOT NULL REFERENCES aliens(id),
    category VARCHAR(32) NOT NULL,
    locked BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (match_id, player_id, category),
    UNIQUE (match_id, alien_id)
);

CREATE TABLE category_results (
    id UUID PRIMARY KEY,
    match_id UUID NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    category VARCHAR(32) NOT NULL,
    p1_alien_id VARCHAR(64) NOT NULL REFERENCES aliens(id),
    p2_alien_id VARCHAR(64) NOT NULL REFERENCES aliens(id),
    p1_score INT NOT NULL,
    p2_score INT NOT NULL,
    p1_points NUMERIC(3,1) NOT NULL,
    p2_points NUMERIC(3,1) NOT NULL,
    winner_player_id UUID REFERENCES players(id),
    is_tie BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (match_id, category)
);

CREATE TABLE match_results (
    match_id UUID PRIMARY KEY REFERENCES matches(id) ON DELETE CASCADE,
    player1_total_points NUMERIC(4,1) NOT NULL,
    player2_total_points NUMERIC(4,1) NOT NULL,
    winner_player_id UUID REFERENCES players(id),
    is_draw BOOLEAN NOT NULL DEFAULT FALSE,
    recorded_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
