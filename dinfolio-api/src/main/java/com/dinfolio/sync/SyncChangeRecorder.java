package com.dinfolio.sync;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;

@Service
public class SyncChangeRecorder {

    private final UserSyncStateRepository stateRepository;
    private final SyncChangeLogRepository changeLogRepository;

    public SyncChangeRecorder(
            UserSyncStateRepository stateRepository,
            SyncChangeLogRepository changeLogRepository
    ) {
        this.stateRepository = stateRepository;
        this.changeLogRepository = changeLogRepository;
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public Long recordUpsert(Long userId, SyncModule module, Long recordId, Long version) {
        return appendChange(userId, module, recordId, SyncOperationType.UPSERT, version);
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public Long recordDelete(Long userId, SyncModule module, Long recordId, Long version) {
        return appendChange(userId, module, recordId, SyncOperationType.DELETE, version);
    }

    @Transactional(propagation = Propagation.REQUIRED)
    public UserSyncState getOrCreateLockedState(Long userId) {
        return stateRepository.findByUserIdForUpdate(userId).orElseGet(() -> {
            try {
                stateRepository.saveAndFlush(new UserSyncState(userId));
            } catch (DataIntegrityViolationException ignored) {
                // Another concurrent transaction initialized the row first; lock and read below.
            }
            return stateRepository.findByUserIdForUpdate(userId)
                    .orElseGet(() -> stateRepository.save(new UserSyncState(userId)));
        });
    }

    private Long appendChange(
            Long userId,
            SyncModule module,
            Long recordId,
            SyncOperationType opType,
            Long version
    ) {
        if (userId == null || recordId == null) {
            return null;
        }
        UserSyncState state = getOrCreateLockedState(userId);
        long nextSeq = state.getLatestSeq() + 1L;
        state.setLatestSeq(nextSeq);
        state.setUpdatedAt(Instant.now());
        stateRepository.save(state);

        changeLogRepository.save(new SyncChangeLog(
                userId,
                nextSeq,
                module,
                recordId,
                opType,
                version != null ? version : 1L
        ));
        return nextSeq;
    }
}
