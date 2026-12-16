package com.ben10draft.alien;

import com.ben10draft.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class AlienService {
    private final AlienRepository alienRepository;

    public AlienService(AlienRepository alienRepository) {
        this.alienRepository = alienRepository;
    }

    @Transactional(readOnly = true)
    public List<AlienDto> getActiveAliens() {
        return alienRepository.findByActiveTrueAndPublishedTrueOrderByNameAsc().stream()
            .map(AlienDto::from)
            .toList();
    }

    @Transactional(readOnly = true)
    public List<AlienDto> getActiveAliensByUniverse(String universeId) {
        if (universeId == null || universeId.isBlank()) {
            return getActiveAliens();
        }
        return alienRepository.findByActiveTrueAndPublishedTrueAndUniverseIdOrderByNameAsc(universeId.trim()).stream()
            .map(AlienDto::from)
            .toList();
    }

    @Transactional(readOnly = true)
    public Map<String, AlienDto> getActiveAlienMap() {
        return getActiveAliens().stream()
            .collect(Collectors.toMap(AlienDto::id, Function.identity()));
    }

    @Transactional(readOnly = true)
    public AlienDto getAlien(String id) {
        return alienRepository.findById(id)
            .map(AlienDto::from)
            .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "ALIEN_NOT_FOUND", "Alien not found: " + id));
    }
}
