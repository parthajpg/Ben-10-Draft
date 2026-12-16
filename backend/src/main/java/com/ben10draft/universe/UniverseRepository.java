package com.ben10draft.universe;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface UniverseRepository extends JpaRepository<UniverseEntity, String> {
    List<UniverseEntity> findByEnabledTrueAndPublishedTrueOrderByNameAsc();
    List<UniverseEntity> findAllByOrderByUpdatedAtDesc();
}
