CREATE TABLE universes (
    id VARCHAR(64) PRIMARY KEY,
    slug VARCHAR(64) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL UNIQUE,
    description TEXT NOT NULL,
    accent_color VARCHAR(16) NOT NULL DEFAULT '#9BCB36',
    bg_color VARCHAR(16) NOT NULL DEFAULT '#111511',
    logo_path VARCHAR(255),
    background_path VARCHAR(255),
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    published BOOLEAN NOT NULL DEFAULT FALSE,
    content_version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

INSERT INTO universes (id, slug, name, description, accent_color, bg_color, enabled, published, content_version) VALUES
('classic', 'classic', 'Classic', 'Original Ben 10 Omnitrix era featuring the first iconic alien roster.', '#9BCB36', '#111511', TRUE, TRUE, 1),
('alien-force', 'alien-force', 'Alien Force', 'Recalibrated Omnitrix era with high-tier cosmic and crystalline aliens.', '#4FB848', '#0D1712', TRUE, TRUE, 1);

ALTER TABLE aliens ADD COLUMN universe_id VARCHAR(64) REFERENCES universes(id);
ALTER TABLE aliens ADD COLUMN published BOOLEAN NOT NULL DEFAULT TRUE;

UPDATE aliens SET universe_id = 'classic' WHERE series = 'Classic';
UPDATE aliens SET universe_id = 'alien-force' WHERE series = 'Alien Force';
UPDATE aliens SET universe_id = 'classic' WHERE universe_id IS NULL;

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY,
    actor VARCHAR(80) NOT NULL,
    action VARCHAR(64) NOT NULL,
    target_type VARCHAR(64) NOT NULL,
    target_id VARCHAR(100),
    details TEXT,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);
