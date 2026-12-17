ALTER TABLE auction_matchup_verdicts
    DROP CONSTRAINT IF EXISTS auction_matchup_verdicts_match_id_slot_key;

ALTER TABLE auction_matchup_verdicts
    ADD CONSTRAINT auction_matchup_verdicts_match_slot_pair_key
        UNIQUE (match_id, slot, alien_a_id, alien_b_id);
