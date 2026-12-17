package com.ben10draft;

import com.ben10draft.ai.*;
import com.ben10draft.alien.AlienDto;
import com.ben10draft.auction.*;
import com.ben10draft.common.ApiException;
import com.ben10draft.common.Category;
import com.ben10draft.common.Rarity;
import com.ben10draft.lore.AlienLoreEntity;
import com.ben10draft.lore.LoreRetrievalService;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;

import java.util.List;
import java.util.Map;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("dev")
class AuctionModeAndAiJudgeTest {

    @Autowired
    private AuctionService auctionService;

    @Autowired
    private AuctionMatchupVerdictRepository verdictRepository;

    @Autowired
    private LoreRetrievalService loreService;

    @Autowired
    private ObjectMapper mapper;

    @Test
    void auctionBiddingBudgetsPlacementAndFallbackWork() {
        var p1 = auctionService.createRoom("Ben");
        var p2 = auctionService.joinRoom(p1.roomCode(), "Kevin");

        auctionService.setReady(p1.roomCode(), p1.playerToken(), true);
        auctionService.setReady(p1.roomCode(), p2.playerToken(), true);
        auctionService.startAuction(p1.roomCode(), p1.playerToken());

        // P1 bids 50, P2 bids too low (55 < 50+25), then P2 outbids at 75
        auctionService.placeBid(p1.roomCode(), p1.playerToken(), 50);
        assertThrows(ApiException.class, () -> auctionService.placeBid(p1.roomCode(), p2.playerToken(), 55));
        assertThrows(ApiException.class, () -> auctionService.placeBid(p1.roomCode(), p2.playerToken(), 5000));

        var out = auctionService.placeBid(p1.roomCode(), p2.playerToken(), 75);
        assertEquals(p1.playerId(), out.outbidPlayerId());

        // P1 passes -> round closes -> P2 wins first alien
        AuctionRoom room = auctionService.passRound(p1.roomCode(), p1.playerToken());
        assertEquals(1, room.players.get(1).acquired.size());
        assertEquals(925, room.players.get(1).budget);

        // Complete remaining acquisitions via alternating bids + passes
        while (room.state == AuctionState.AUCTION_ACTIVE) {
            if (room.players.get(0).acquired.size() < 5) {
                auctionService.placeBid(p1.roomCode(), p1.playerToken(), 50);
                room = auctionService.passRound(p1.roomCode(), p2.playerToken());
            } else {
                auctionService.placeBid(p1.roomCode(), p2.playerToken(), 50);
                room = auctionService.passRound(p1.roomCode(), p1.playerToken());
            }
        }

        assertEquals(AuctionState.LINEUP_PLACEMENT, room.state);
        assertEquals(5, room.players.get(0).acquired.size());
        assertEquals(5, room.players.get(1).acquired.size());

        // Incomplete lock rejected
        assertThrows(ApiException.class, () -> auctionService.lockLineup(p1.roomCode(), p1.playerToken()));

        // Place 5 aliens for each & test swap
        AuctionSlot[] slots = AuctionSlot.values();
        for (int i = 0; i < 5; i++) {
            auctionService.placeAlien(p1.roomCode(), p1.playerToken(), slots[i], room.players.get(0).acquired.get(i).id());
            auctionService.placeAlien(p1.roomCode(), p2.playerToken(), slots[i], room.players.get(1).acquired.get(i).id());
        }
        // Swap S1 and S2 for P1
        String s1Before = room.players.get(0).placements.get(AuctionSlot.S1);
        String s2Before = room.players.get(0).placements.get(AuctionSlot.S2);
        auctionService.placeAlien(p1.roomCode(), p1.playerToken(), AuctionSlot.S1, s2Before);
        assertEquals(s2Before, room.players.get(0).placements.get(AuctionSlot.S1));
        assertEquals(s1Before, room.players.get(0).placements.get(AuctionSlot.S2));

        // Lock both & verify post-lock modification is rejected
        assertFalse(auctionService.lockLineup(p1.roomCode(), p1.playerToken()));
        assertThrows(ApiException.class, () ->
            auctionService.placeAlien(p1.roomCode(), p1.playerToken(), AuctionSlot.S1, s1Before)
        );
        assertTrue(auctionService.lockLineup(p1.roomCode(), p2.playerToken()));

        // Verify 4-player (up to 8) room join & start works cleanly
        var m1 = auctionService.createRoom("Host", 4);
        var m2 = auctionService.joinRoom(m1.roomCode(), "P2");
        var m3 = auctionService.joinRoom(m1.roomCode(), "P3");
        var m4 = auctionService.joinRoom(m1.roomCode(), "P4");
        assertThrows(ApiException.class, () -> auctionService.joinRoom(m1.roomCode(), "P5"));
        auctionService.setReady(m1.roomCode(), m1.playerToken(), true);
        auctionService.setReady(m1.roomCode(), m2.playerToken(), true);
        auctionService.setReady(m1.roomCode(), m3.playerToken(), true);
        auctionService.setReady(m1.roomCode(), m4.playerToken(), true);
        var multiRoom = auctionService.startAuction(m1.roomCode(), m1.playerToken());
        assertEquals(4, multiRoom.players.size());
        assertEquals(AuctionState.AUCTION_ACTIVE, multiRoom.state);

        // Without API key configured, judge honestly returns NEEDS_REVIEW for all 5 slots
        AuctionRoom done = auctionService.evaluateAllMatchups(p1.roomCode());
        assertEquals(AuctionState.MATCH_COMPLETED, done.state);
        assertEquals(5, done.verdicts.size());
        assertEquals(5, done.needsReviewCount);
        assertTrue(done.isDraw);
    }

    @Test
    void fourPlayerAuctionEvaluatesAndPersistsAllFifteenMatchups() {
        var m1 = auctionService.createRoom("Host", 4);
        var m2 = auctionService.joinRoom(m1.roomCode(), "P2");
        var m3 = auctionService.joinRoom(m1.roomCode(), "P3");
        var m4 = auctionService.joinRoom(m1.roomCode(), "P4");
        var tokens = List.of(m1.playerToken(), m2.playerToken(), m3.playerToken(), m4.playerToken());
        for (String t : tokens) {
            auctionService.setReady(m1.roomCode(), t, true);
        }
        AuctionRoom multiRoom = auctionService.startAuction(m1.roomCode(), m1.playerToken());

        while (multiRoom.state == AuctionState.AUCTION_ACTIVE) {
            int buyerIdx = -1;
            for (int i = 0; i < multiRoom.players.size(); i++) {
                if (multiRoom.players.get(i).acquired.size() < 5) {
                    buyerIdx = i;
                    break;
                }
            }
            assertTrue(buyerIdx >= 0);
            auctionService.placeBid(m1.roomCode(), tokens.get(buyerIdx), 50);
            for (int i = 0; i < tokens.size(); i++) {
                if (i != buyerIdx) {
                    multiRoom = auctionService.passRound(m1.roomCode(), tokens.get(i));
                    if (multiRoom.state != AuctionState.AUCTION_ACTIVE || multiRoom.highestBid == 0) {
                        break;
                    }
                }
            }
        }

        assertEquals(AuctionState.LINEUP_PLACEMENT, multiRoom.state);
        AuctionSlot[] slots = AuctionSlot.values();
        for (int p = 0; p < 4; p++) {
            for (int s = 0; s < 5; s++) {
                auctionService.placeAlien(
                    m1.roomCode(),
                    tokens.get(p),
                    slots[s],
                    multiRoom.players.get(p).acquired.get(s).id()
                );
            }
            boolean startJudging = auctionService.lockLineup(m1.roomCode(), tokens.get(p));
            assertEquals(p == 3, startJudging);
        }

        AuctionRoom completed = auctionService.evaluateAllMatchups(m1.roomCode());
        assertEquals(AuctionState.MATCH_COMPLETED, completed.state);
        assertEquals(15, completed.verdicts.size());
        assertEquals(15, verdictRepository.findByMatchIdOrderBySlotAsc(completed.matchId).size());
    }

    @Test
    void aiJudgeHandlesValidDrawNeedsReviewAndInvalidJson() {
        AiProviderClient stub = new AiProviderClient() {
            int calls = 0;
            @Override public String providerName() { return "GEMINI"; }
            @Override public boolean isConfigured() { return true; }
            @Override public String generateJsonVerdict(String model, String sys, String usr) {
                calls++;
                if (calls == 1) {
                    return "{\"verdict\":\"PLAYER_1_WIN\",\"explanation\":\"Canon counter\",\"abilitiesConsidered\":\"Fire\",\"countersConsidered\":\"Water\",\"canonEvidence\":\"OS\",\"sourceReferences\":\"Classic\",\"confidence\":\"HIGH\",\"evidenceBasis\":\"HYPOTHETICAL_CANON\"}";
                }
                if (calls == 2) {
                    return "{\"verdict\":\"DRAW\",\"explanation\":\"Stalemate\",\"abilitiesConsidered\":\"Both\",\"countersConsidered\":\"None\",\"canonEvidence\":\"OS\",\"sourceReferences\":\"Classic\",\"confidence\":\"MEDIUM\",\"evidenceBasis\":\"HYPOTHETICAL_CANON\"}";
                }
                return "NOT_VALID_JSON";
            }
        };

        AiBattleJudgeService judge = new AiBattleJudgeService(loreService, List.of(stub), mapper);
        AuctionConfigEntity cfg = new AuctionConfigEntity();
        AlienDto a = dummyAlien("heatblast", "Heatblast");
        AlienDto b = dummyAlien("four-arms", "Four Arms");

        var v1 = judge.judgeMatchup("S1", "p1", "p2", a, b, cfg);
        assertEquals("PLAYER_1_WIN", v1.verdict());
        assertEquals("p1", v1.winningPlayerId());

        var v2 = judge.judgeMatchup("S2", "p1", "p2", a, b, cfg);
        assertEquals("DRAW", v2.verdict());
        assertNull(v2.winningPlayerId());

        var v3 = judge.judgeMatchup("S3", "p1", "p2", a, b, cfg);
        assertEquals("NEEDS_REVIEW", v3.verdict());
    }

    private AlienDto dummyAlien(String id, String name) {
        return new AlienDto(id, name, "Classic", "classic", Rarity.RARE, "d", "s", "st", "w",
            Map.of(Category.IQ, 50, Category.STRENGTH, 50, Category.SPEED, 50, Category.DURABILITY, 50, Category.BATTLE_IQ, 50, Category.SPECIAL_ABILITY, 50),
            "p", "b", "PLACEHOLDER", true, true);
    }
}
