package com.ben10draft.ai;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface AuctionMatchRepository extends JpaRepository<AuctionMatchEntity, UUID> {
    List<AuctionMatchEntity> findTop20ByOrderByCreatedAtDesc();
}
