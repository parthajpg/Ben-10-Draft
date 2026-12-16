package com.ben10draft.alien;

import com.ben10draft.common.Rarity;
import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface AlienRepository extends JpaRepository<AlienEntity, String> {
    List<AlienEntity> findByActiveTrueOrderByNameAsc();
    List<AlienEntity> findByActiveTrueAndPublishedTrueOrderByNameAsc();
    List<AlienEntity> findByActiveTrueAndPublishedTrueAndUniverseIdOrderByNameAsc(String universeId);
    List<AlienEntity> findByActiveTrueAndRarity(Rarity rarity);
    long countByUniverseId(String universeId);
    List<AlienEntity> findTop5ByOrderByUpdatedAtDesc();
}
