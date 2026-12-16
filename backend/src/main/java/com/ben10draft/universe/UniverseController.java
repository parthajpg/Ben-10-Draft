package com.ben10draft.universe;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/universes")
public class UniverseController {

    private final UniverseRepository universeRepository;

    public UniverseController(UniverseRepository universeRepository) {
        this.universeRepository = universeRepository;
    }

    @GetMapping
    public List<UniverseEntity> listPublishedUniverses() {
        return universeRepository.findByEnabledTrueAndPublishedTrueOrderByNameAsc();
    }
}
