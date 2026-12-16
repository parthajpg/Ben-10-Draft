package com.ben10draft.alien;

import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api/aliens")
public class AlienController {
    private final AlienService alienService;

    public AlienController(AlienService alienService) {
        this.alienService = alienService;
    }

    @GetMapping
    public List<AlienDto> listActiveAliens(@RequestParam(required = false) String universeId) {
        return alienService.getActiveAliensByUniverse(universeId);
    }

    @GetMapping("/{id}")
    public AlienDto getAlien(@PathVariable String id) {
        return alienService.getAlien(id);
    }
}
