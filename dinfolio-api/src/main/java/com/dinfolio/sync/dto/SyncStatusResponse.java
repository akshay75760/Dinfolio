package com.dinfolio.sync.dto;

import java.time.Instant;

public record SyncStatusResponse(
        Long userId,
        Long latestSeq,
        Long minValidSeq,
        Instant serverTime
) {}
