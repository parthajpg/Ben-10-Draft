package com.ben10draft.player;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface CoinTransactionRepository extends JpaRepository<CoinTransactionEntity, UUID> {
    List<CoinTransactionEntity> findTop25ByPlayerIdOrderByCreatedAtDesc(String playerId);
}
