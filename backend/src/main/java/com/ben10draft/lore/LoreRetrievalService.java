package com.ben10draft.lore;

import org.springframework.stereotype.Service;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class LoreRetrievalService {

    private final AlienLoreRepository loreRepository;
    private final Map<String, AlienLoreEntity> cache = new ConcurrentHashMap<>();

    public LoreRetrievalService(AlienLoreRepository loreRepository) {
        this.loreRepository = loreRepository;
    }

    public Optional<AlienLoreEntity> getLore(String alienId) {
        AlienLoreEntity cached = cache.get(alienId);
        if (cached != null) return Optional.of(cached);
        Optional<AlienLoreEntity> loaded = loreRepository.findById(alienId);
        loaded.ifPresent(e -> cache.put(alienId, e));
        return loaded;
    }

    public void evict(String alienId) {
        cache.remove(alienId);
    }
}
