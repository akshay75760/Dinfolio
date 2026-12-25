package com.dinfolio.sync;

import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface SyncChangeLogRepository extends JpaRepository<SyncChangeLog, Long> {

    List<SyncChangeLog> findByUserIdAndSyncSeqGreaterThanOrderBySyncSeqAsc(
            Long userId, Long sinceSeq, Pageable pageable
    );
}
