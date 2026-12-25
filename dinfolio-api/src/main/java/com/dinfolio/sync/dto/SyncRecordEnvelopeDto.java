package com.dinfolio.sync.dto;

import com.dinfolio.sync.SyncModule;
import com.dinfolio.sync.SyncOperationType;

import java.time.Instant;
import java.util.Map;

public record SyncRecordEnvelopeDto(
        SyncModule module,
        Long recordId,
        SyncOperationType operationType,
        Long version,
        Long syncSeq,
        Instant modifiedAt,
        Map<String, Object> data
) {}
