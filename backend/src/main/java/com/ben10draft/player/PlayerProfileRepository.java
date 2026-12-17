package com.ben10draft.player;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface PlayerProfileRepository extends JpaRepository<PlayerProfileEntity, String> {
    Optional<PlayerProfileEntity> findByAuthUserId(String authUserId);
    List<PlayerProfileEntity> findTop20ByOrderByWinsDescXpDesc();
}
