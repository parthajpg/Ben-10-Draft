ALTER TABLE player_profiles ADD COLUMN auth_user_id VARCHAR(128) UNIQUE;
ALTER TABLE player_profiles ADD COLUMN email VARCHAR(160);
ALTER TABLE player_profiles ADD COLUMN avatar_url TEXT;
ALTER TABLE player_profiles ADD COLUMN is_guest BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE player_profiles ADD COLUMN favorite_alien_id VARCHAR(64);

CREATE TABLE match_history_participants (
    id UUID PRIMARY KEY,
    history_id UUID NOT NULL REFERENCES match_history_entries(id) ON DELETE CASCADE,
    profile_id VARCHAR(64) NOT NULL,
    won BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE INDEX idx_mhp_profile_id ON match_history_participants(profile_id);
