package com.ben10draft.player;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface PlayerProfileRepository extends JpaRepository<PlayerProfileEntity, String> {
    List<PlayerProfileEntity> findTop20ByOrderByWinsDescXpDesc();
}
