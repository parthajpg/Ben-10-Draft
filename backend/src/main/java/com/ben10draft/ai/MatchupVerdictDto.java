package com.ben10draft.ai;

public record MatchupVerdictDto(
    String slot,
    String alienAId,
    String alienAName,
    String alienBId,
    String alienBName,
    String verdict,
    String winningPlayerId,
    String explanation,
    String abilitiesConsidered,
    String countersConsidered,
    String canonEvidence,
    String sourceReferences,
    String confidence,
    String evidenceBasis,
    String aiProvider,
    String aiModel,
    long latencyMs
) {}
