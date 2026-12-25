package com.dinfolio.sync.dto;

import com.dinfolio.sync.SyncModule;

import java.util.List;
import java.util.Map;

public record SyncBootstrapResponse(
        String phase,
        SyncModule module,
        Long serverSyncSeq,
        Long nextAfterId,
        boolean hasMore,
        Map<SyncModule, List<Map<String, Object>>> priorityData,
        List<Map<String, Object>> records
) {}
