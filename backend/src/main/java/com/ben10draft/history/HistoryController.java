package com.ben10draft.history;

import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/history")
public class HistoryController {
    private final HistoryService historyService;

    public HistoryController(HistoryService historyService) {
        this.historyService = historyService;
    }

    @GetMapping
    public List<HistoryService.MatchSummary> recent(@RequestParam(required = false) String profileId) {
        if (profileId != null && !profileId.isBlank()) {
            return historyService.getMatchesForProfile(profileId.trim());
        }
        return historyService.getRecentMatches();
    }
}
