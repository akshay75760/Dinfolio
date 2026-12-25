package com.dinfolio.sync.dto;

import java.util.List;

public record SyncPullResponse(
        Long serverSyncSeq,
        Long minValidSeq,
        boolean cursorResetRequired,
        boolean hasMore,
        List<SyncRecordEnvelopeDto> changes
) {}
