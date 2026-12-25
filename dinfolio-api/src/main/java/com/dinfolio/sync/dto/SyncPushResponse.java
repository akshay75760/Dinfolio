package com.dinfolio.sync.dto;

import com.dinfolio.sync.SyncModule;

import java.util.List;
import java.util.Map;

public record SyncPushResponse(
        Long serverSyncSeq,
        List<SyncPushAckDto> acknowledgements
) {
    public record SyncPushAckDto(
            String operationId,
            SyncModule module,
            Long clientRecordId,
            Long serverRecordId,
            Long resultingVersion,
            String status, // APPLIED, DUPLICATE, CONFLICT, PERMANENT_ERROR
            String errorMessage,
            Map<String, Object> serverRecord
    ) {}
}
