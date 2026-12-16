package com.ben10draft.ai;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface AuctionMatchupVerdictRepository extends JpaRepository<AuctionMatchupVerdictEntity, UUID> {
    List<AuctionMatchupVerdictEntity> findByMatchIdOrderBySlotAsc(UUID matchId);
    List<AuctionMatchupVerdictEntity> findTop30ByOrderByCreatedAtDesc();
}
