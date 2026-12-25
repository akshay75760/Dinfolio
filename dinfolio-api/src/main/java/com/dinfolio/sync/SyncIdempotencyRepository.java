package com.dinfolio.sync;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface SyncIdempotencyRepository extends JpaRepository<SyncIdempotency, Long> {

    Optional<SyncIdempotency> findByUserIdAndOperationId(Long userId, String operationId);
}
