package com.ben10draft.history;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.UUID;

public interface MatchHistoryParticipantRepository extends JpaRepository<MatchHistoryParticipantEntity, UUID> {
    List<MatchHistoryParticipantEntity> findByProfileId(String profileId);
}
