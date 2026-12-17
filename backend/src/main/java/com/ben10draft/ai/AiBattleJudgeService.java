package com.ben10draft.ai;

import com.ben10draft.alien.AlienDto;
import com.ben10draft.auction.AuctionConfigEntity;
import com.ben10draft.lore.AlienLoreEntity;
import com.ben10draft.lore.LoreRetrievalService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class AiBattleJudgeService {
    private static final Logger log = LoggerFactory.getLogger(AiBattleJudgeService.class);
    private static final Set<String> VALID_VERDICTS = Set.of("PLAYER_1_WIN", "PLAYER_2_WIN", "DRAW", "NEEDS_REVIEW");

    private final LoreRetrievalService loreService;
    private final Map<String, AiProviderClient> providers;
    private final ObjectMapper mapper;

    public AiBattleJudgeService(
        LoreRetrievalService loreService,
        List<AiProviderClient> providerList,
        ObjectMapper mapper
    ) {
        this.loreService = loreService;
        this.providers = providerList.stream()
            .collect(Collectors.toMap(p -> p.providerName().toUpperCase(), Function.identity()));
        this.mapper = mapper;
    }

    public MatchupVerdictDto judgeMatchup(
        String slot,
        String player1Id,
        String player2Id,
        AlienDto alienA,
        AlienDto alienB,
        AuctionConfigEntity config
    ) {
        String providerKey = config.getAiProvider() != null ? config.getAiProvider().toUpperCase() : "GEMINI";
        AiProviderClient client = providers.get(providerKey);
        String model = config.getAiModel() != null ? config.getAiModel() : "gemini-2.5-flash";

        if (client == null || !client.isConfigured()) {
            // Fall back to any configured provider (e.g., GROQ if GEMINI key is absent)
            Optional<AiProviderClient> alt = providers.values().stream()
                .filter(AiProviderClient::isConfigured)
                .findFirst();
            if (alt.isPresent()) {
                client = alt.get();
                providerKey = client.providerName();
                model = "GROQ".equals(providerKey) ? "openai/gpt-oss-120b" : "gemini-2.5-flash";
            } else {
                return needsReview(
                    slot, alienA, alienB, providerKey, model, 0,
                    "AI judge provider '" + providerKey + "' is not configured with an API key on the server."
                );
            }
        }

        AlienLoreEntity loreA = loreService.getLore(alienA.id()).orElse(null);
        AlienLoreEntity loreB = loreService.getLore(alienB.id()).orElse(null);
        if (loreA == null || loreB == null) {
            return needsReview(
                slot, alienA, alienB, providerKey, model, 0,
                "Missing structured canon lore profile for one or both combatants."
            );
        }

        String systemPrompt = """
            You are a strict, decisive Ben 10 Canon Battle Judge.
            Evaluate a neutral 1v1 fight between Alien A (Player 1) and Alien B (Player 2) based on their POWERS, abilities, feats, counters, and weaknesses.
            RULES:
            - Judge decisively by comparing how their demonstrated official canon powers and weaknesses interact in combat.
            - NEVER use game card numbers, IQ/STR/SPD ratings, or fan theories.
            - Standard forms only; neutral dry-land arena; no prep time; no outside help; no plot armor.
            - Never hallucinate fake abilities, victories, or episode citations.
            - If the two aliens have never fought on-screen (such as two Omnitrix transformations), you MUST still make a strong, reasoned hypothetical judgment using their demonstrated canon powers and weaknesses, and set "evidenceBasis" to "HYPOTHETICAL_CANON" (never pretend a canonical fight happened).
            - Return "DRAW" only for true power stalemates (e.g., neither can harm or overcome the other).
            - Return "NEEDS_REVIEW" ONLY if the provided lore profiles are missing or lack ability information.
            Return ONLY valid JSON with these exact keys:
            {
              "verdict": "PLAYER_1_WIN" | "PLAYER_2_WIN" | "DRAW" | "NEEDS_REVIEW",
              "explanation": "strong, concise 2-3 sentence power-based canon reasoning",
              "abilitiesConsidered": "key powers/abilities of both",
              "countersConsidered": "key counters/weaknesses",
              "canonEvidence": "confirmed canon feats and how they interact hypothetically",
              "sourceReferences": "known series/continuity references without fabricating episode numbers",
              "confidence": "HIGH" | "MEDIUM" | "LOW",
              "evidenceBasis": "DIRECT_CANON" | "HYPOTHETICAL_CANON" | "INSUFFICIENT_EVIDENCE"
            }
            """;

        String userPrompt = String.format("""
            SLOT: %s
            ALIEN A (Player 1): %s (%s)
            - Abilities: %s
            - Feats: %s
            - Weaknesses: %s
            - Limitations: %s
            - Notable fights: %s

            ALIEN B (Player 2): %s (%s)
            - Abilities: %s
            - Feats: %s
            - Weaknesses: %s
            - Limitations: %s
            - Notable fights: %s
            """,
            slot,
            alienA.name(), loreA.getContinuity(), loreA.getCanonicalAbilities(), loreA.getDemonstratedFeats(),
            loreA.getWeaknesses(), loreA.getLimitations(), loreA.getNotableFights(),
            alienB.name(), loreB.getContinuity(), loreB.getCanonicalAbilities(), loreB.getDemonstratedFeats(),
            loreB.getWeaknesses(), loreB.getLimitations(), loreB.getNotableFights()
        );

        long start = System.currentTimeMillis();
        Exception lastErr = null;
        for (int attempt = 1; attempt <= 2; attempt++) {
            try {
                String raw = client.generateJsonVerdict(model, systemPrompt, userPrompt);
                long latency = System.currentTimeMillis() - start;
                JsonNode json = mapper.readTree(raw);
                String verdict = json.path("verdict").asText("");
                if (!VALID_VERDICTS.contains(verdict)) {
                    throw new IllegalArgumentException("Invalid verdict: " + verdict);
                }
                String winnerId = switch (verdict) {
                    case "PLAYER_1_WIN" -> player1Id;
                    case "PLAYER_2_WIN" -> player2Id;
                    default -> null;
                };
                return new MatchupVerdictDto(
                    slot,
                    alienA.id(), alienA.name(),
                    alienB.id(), alienB.name(),
                    verdict,
                    winnerId,
                    nonBlank(json.path("explanation").asText(), "Canon evaluation completed."),
                    nonBlank(json.path("abilitiesConsidered").asText(), "Standard canon abilities."),
                    nonBlank(json.path("countersConsidered").asText(), "Standard canon weaknesses."),
                    nonBlank(json.path("canonEvidence").asText(), "Hypothetical canon comparison."),
                    nonBlank(json.path("sourceReferences").asText(), loreA.getSourceReferences() + "; " + loreB.getSourceReferences()),
                    nonBlank(json.path("confidence").asText(), "MEDIUM"),
                    nonBlank(json.path("evidenceBasis").asText(), "HYPOTHETICAL_CANON"),
                    providerKey,
                    model,
                    latency
                );
            } catch (Exception ex) {
                lastErr = ex;
                log.warn("AI judge attempt {} failed for {} vs {}: {}", attempt, alienA.name(), alienB.name(), ex.getMessage());
                if (attempt == 1 && ex.getMessage() != null && ex.getMessage().contains("429")) {
                    try {
                        Thread.sleep(750L);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                    }
                }
            }
        }

        long latency = System.currentTimeMillis() - start;
        return needsReview(
            slot, alienA, alienB, providerKey, model, latency,
            "AI judge unavailable or returned invalid response (" + (lastErr != null ? lastErr.getMessage() : "unknown") + "). Marked NEEDS_REVIEW."
        );
    }

    private MatchupVerdictDto needsReview(
        String slot, AlienDto a, AlienDto b, String provider, String model, long latencyMs, String reason
    ) {
        return new MatchupVerdictDto(
            slot,
            a.id(), a.name(),
            b.id(), b.name(),
            "NEEDS_REVIEW",
            null,
            reason,
            "Requires admin/AI review",
            "Requires admin/AI review",
            "Insufficient automated verdict",
            "Ben 10 canon lore",
            "LOW",
            "INSUFFICIENT_EVIDENCE",
            provider,
            model,
            latencyMs
        );
    }

    private String nonBlank(String s, String fallback) {
        return (s == null || s.isBlank()) ? fallback : s.trim();
    }
}
