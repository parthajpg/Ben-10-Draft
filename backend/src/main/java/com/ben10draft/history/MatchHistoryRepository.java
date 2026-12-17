package com.ben10draft.history;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface MatchHistoryRepository extends JpaRepository<MatchHistoryEntity, UUID> {
    List<MatchHistoryEntity> findTop50ByOrderByCompletedAtDesc();
}
