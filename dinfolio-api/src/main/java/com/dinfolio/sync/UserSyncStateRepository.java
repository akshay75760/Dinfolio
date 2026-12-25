package com.dinfolio.sync;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface UserSyncStateRepository extends JpaRepository<UserSyncState, Long> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM UserSyncState u WHERE u.userId = :userId")
    Optional<UserSyncState> findByUserIdForUpdate(@Param("userId") Long userId);
}
