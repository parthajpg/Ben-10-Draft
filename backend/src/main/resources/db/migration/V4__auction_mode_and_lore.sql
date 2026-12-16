CREATE TABLE auction_config (
    id VARCHAR(32) PRIMARY KEY,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    starting_budget INT NOT NULL DEFAULT 1000,
    starting_bid INT NOT NULL DEFAULT 50,
    min_increment INT NOT NULL DEFAULT 25,
    auction_duration_seconds INT NOT NULL DEFAULT 15,
    aliens_per_player INT NOT NULL DEFAULT 5,
    allow_duplicate_across_matches BOOLEAN NOT NULL DEFAULT TRUE,
    ai_provider VARCHAR(32) NOT NULL DEFAULT 'GEMINI',
    ai_model VARCHAR(80) NOT NULL DEFAULT 'gemini-2.5-flash',
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

INSERT INTO auction_config (id, enabled, starting_budget, starting_bid, min_increment, auction_duration_seconds, aliens_per_player, allow_duplicate_across_matches, ai_provider, ai_model)
VALUES ('default', TRUE, 1000, 50, 25, 15, 5, TRUE, 'GEMINI', 'gemini-2.5-flash');

CREATE TABLE alien_lore (
    alien_id VARCHAR(64) PRIMARY KEY REFERENCES aliens(id) ON DELETE CASCADE,
    continuity VARCHAR(80) NOT NULL,
    canonical_abilities TEXT NOT NULL,
    demonstrated_feats TEXT NOT NULL,
    weaknesses TEXT NOT NULL,
    limitations TEXT NOT NULL,
    notable_fights TEXT NOT NULL,
    transformations TEXT NOT NULL,
    source_references TEXT NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW()
);

INSERT INTO alien_lore (alien_id, continuity, canonical_abilities, demonstrated_feats, weaknesses, limitations, notable_fights, transformations, source_references) VALUES
('heatblast', 'Original Series (Classic)', 'Pyrokinesis, magma generation, fireballs, flame propulsion flight, heat absorption', 'Vaporized large volumes of water; melted steel and stone; created localized supernova-level heat bursts when enraged', 'Water and fire-retardant foam extinguish flames and weaken output; cold environments', 'Cannot breathe underwater; reckless heat risks collateral damage', 'Fought Dr. Animo mutants, Vilgax drones, Hex, and Kevin 11', 'Standard Pyronite form', 'Ben 10 Original Series canon'),
('four-arms', 'Original Series (Classic)', 'Superhuman strength, four-armed melee combat, shockwave hand-clap, high-altitude leaping, dense armored skin', 'Lifted and threw massive vehicles and machinery; matched heavy hitters in close quarters; stunned multiple foes with sonic claps', 'Lower agility against tiny or supersonic opponents; large target profile', 'Primarily close-range fighter; lacks ranged energy projection', 'Fought Kevin 11, Vilgax, and Forever Knights', 'Standard Tetramand form', 'Ben 10 Original Series canon'),
('xlr8', 'Original Series (Classic)', 'Extreme superhuman speed, friction manipulation, rapid multi-strike combos, vortex generation, water/wall running', 'Moved fast enough to appear frozen in time to normal observers; deflected projectiles via speed', 'Lower physical durability than heavy bruisers; slippery, icy, or magnetized terrain disrupts traction', 'Sustained damage from unexpected traps or area-of-effect attacks', 'Outmaneuvered Vilgax drones and Forever Knights', 'Standard Kineceleran form', 'Ben 10 Original Series canon'),
('diamondhead', 'Original Series (Classic)', 'Crystalline physiology, crystal weapon/shield constructs, shard projectiles, energy refraction and reflection', 'Survived extreme impacts and laser blasts; deflected energy beams off crystal body; reshaped limbs into blades and barriers', 'High-frequency sonic vibrations can crack or shatter Petrosapien crystal', 'Less mobile than dedicated flyers or speedsters', 'Defeated Vilgax in Alien Force; battled Kevin 11 and Kraab', 'Standard Petrosapien form', 'Ben 10 Classic & Alien Force canon'),
('grey-matter', 'Original Series (Classic)', 'Galvan super-intellect, micro-scale infiltration, wall-clinging, mechanical/circuit sabotage', 'Hacked advanced alien tech mid-combat; bypassed complex security systems and outsmarted larger foes', 'Extremely low physical strength and durability; vulnerable to stepping/swatting if spotted', 'Relies entirely on environment, tech, or tactical traps', 'Disabled Forever Knight and Dr. Animo devices', 'Standard Galvan form', 'Ben 10 Original Series canon'),
('upgrade', 'Original Series (Classic)', 'Technopathy, liquid-metal merging with machinery, optic plasma laser, shape-shifting malleability', 'Upgraded ordinary vehicles and weapons into advanced sci-fi combat rigs; regenerated from liquid-metal form', 'Vulnerable to electrical surges, magnetic pulses, and being separated from host tech', 'Requires external technology to reach peak offensive potential', 'Merged with Rustbucket, arcade/military tech, and alien machinery', 'Standard Galvanic Mechamorph form', 'Ben 10 Original Series canon'),
('ghostfreak', 'Original Series (Classic)', 'Intangibility, invisibility, flight, body possession, telekinetic blasts, sharp claws', 'Phased through solid walls and attacks; possessed enemies to control their bodies', 'Intense sunlight burns and weakens Ectonurite tissue when unprotected', 'Possession can be resisted by strong-willed or non-biological targets', 'Battled Ben Tennyson and Zombozo', 'Standard Ectonurite form (Zs''Skayr genetics)', 'Ben 10 Original Series canon'),
('wildmutt', 'Original Series (Classic)', 'Enhanced olfactory and auditory tracking, razor claws and fangs, high-speed feral agility', 'Tracked invisible or camouflaged targets; overpowered armed henchmen in melee', 'Sensitive to overwhelming loud noises and pungent odors; lacks sight', 'No ranged attacks or speech; relies on close-quarters ferocity', 'Fought Megawatts and Animo creatures', 'Standard Vulpimancer form', 'Ben 10 Original Series canon'),
('cannonbolt', 'Original Series (Classic)', 'Armored spherical curling, high-speed kinetic ricochet, impact resistance', 'Survived atmospheric re-entry and destroyed the Great One tick from within', 'Poor steering and balance on narrow, slick, or sticky surfaces', 'Vulnerable when uncurled between rolls', 'Defeated The Great One and Kevin 11', 'Standard Arburian Pelarota form', 'Ben 10 Original Series canon'),
('stinkfly', 'Original Series (Classic)', 'Sustained winged flight, 360-degree eyestalk vision, pressurized sticky slime and toxin streams', 'Carried heavy loads mid-air; immobilized fast or melee foes with adhesive goo', 'Wings become heavy and unusable if soaked in water; fragile body compared to bruisers', 'Slime can be burned or dissolved by intense heat/energy', 'Aerial support against Dr. Animo and Vilgax drones', 'Standard Lepidopterran form', 'Ben 10 Original Series canon'),
('ripjaws', 'Original Series (Classic)', 'High-speed swimming, steel-crushing jaws, claws, underwater breathing', 'Bit through thick steel hulls and underwater machinery', 'Rapidly dehydrates on dry land without water', 'Severely disadvantaged in arid or terrestrial neutral arenas without water', 'Fought underwater Kraken and aquatic threats', 'Standard Piscciss Volann form', 'Ben 10 Original Series canon'),
('way-big', 'Original Series (Classic)', 'Colossal To''kustar size, cosmic ray energy beams, immense strength and durability', 'Overpowered Vilgax and giant cosmic threats; projected devastating cosmic storms/rays', 'Fin on head is a sensitive weak spot; slower reaction against tiny agile targets', 'Massive size makes stealth impossible', 'Threw Vilgax into space; battled Malware and giant threats', 'Standard To''kustar form', 'Ben 10 Original Series canon'),
('chromastone', 'Alien Force', 'Ultraviolet/energy absorption and redirection, flight, crystalline durability', 'Absorbed high-powered lasers and electrical attacks, converting them into energy blasts', 'Can be overwhelmed by extreme physical ambushes or energy beyond absorption threshold', 'Requires energy or close-range crystalline strikes', 'Battled Highbreed and Cash/Techadon', 'Standard Crystalsapien form', 'Ben 10 Alien Force canon'),
('humungousaur', 'Alien Force', 'Colossal brute strength, armored hide, size growth up to ~60 feet, tail slam', 'Lifted massive structures and overpowered Highbreed commanders', 'Low speed and agility; vulnerable to ranged kiting and energy attacks', 'Limited ranged combat options', 'Battled Highbreed, Vilgax, and Aggregor', 'Base and grown Vaxasaurian form', 'Ben 10 Alien Force canon'),
('alien-x', 'Alien Force', 'Near-omnipotent reality warping, invulnerability, time/space manipulation, cosmic regeneration', 'Recreated the universe and reversed massive destruction once personalities agreed', 'Requires consensus between Bellicus and Serena before acting', 'Internal debate can leave Alien X motionless and unable to act in time', 'Fought Galactic Gladiator (Omniverse)', 'Standard Celestialsapien form', 'Ben 10 Alien Force & Omniverse canon');

CREATE TABLE auction_matches (
    id UUID PRIMARY KEY,
    room_code VARCHAR(16) NOT NULL,
    state VARCHAR(32) NOT NULL,
    player1_id VARCHAR(64) NOT NULL,
    player2_id VARCHAR(64),
    player1_wins INT NOT NULL DEFAULT 0,
    player2_wins INT NOT NULL DEFAULT 0,
    draws INT NOT NULL DEFAULT 0,
    needs_review_count INT NOT NULL DEFAULT 0,
    winner_player_id VARCHAR(64),
    is_draw BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    completed_at TIMESTAMP WITH TIME ZONE
);

CREATE TABLE auction_matchup_verdicts (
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
    UNIQUE (match_id, slot)
);
