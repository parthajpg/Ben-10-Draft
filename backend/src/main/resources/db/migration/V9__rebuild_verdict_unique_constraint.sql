CREATE TABLE auction_matchup_verdicts_new (
    id UUID PRIMARY KEY,
    match_id UUID NOT NULL REFERENCES auction_matches(id) ON DELETE CASCADE,
    slot VARCHAR(8) NOT NULL,
    alien_a_id VARCHAR(64) NOT NULL REFERENCES aliens(id),
    alien_b_id VARCHAR(64) NOT NULL REFERENCES aliens(id),
    verdict VARCHAR(32) NOT NULL,
    winning_player_id VARCHAR(64),
    explanation TEXT NOT NULL,
    abilities_considered TEXT NOT NULL,
    counters_considered TEXT NOT NULL,
    canon_evidence TEXT NOT NULL,
    source_references TEXT NOT NULL,
    confidence VARCHAR(24) NOT NULL,
    evidence_basis VARCHAR(32) NOT NULL,
    ai_provider VARCHAR(32) NOT NULL,
    ai_model VARCHAR(80) NOT NULL,
    latency_ms BIGINT NOT NULL DEFAULT 0,
    reviewed_by_admin BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    UNIQUE (match_id, slot, alien_a_id, alien_b_id)
);

INSERT INTO auction_matchup_verdicts_new
SELECT id, match_id, slot, alien_a_id, alien_b_id, verdict, winning_player_id,
       explanation, abilities_considered, counters_considered, canon_evidence,
       source_references, confidence, evidence_basis, ai_provider, ai_model,
       latency_ms, reviewed_by_admin, created_at
FROM auction_matchup_verdicts;

DROP TABLE auction_matchup_verdicts;
ALTER TABLE auction_matchup_verdicts_new RENAME TO auction_matchup_verdicts;
