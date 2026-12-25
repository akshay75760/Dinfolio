package com.dinfolio.sync;

import com.dinfolio.config.SecurityUtil;
import com.dinfolio.sync.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/sync")
@Tag(name = "Offline Synchronization", description = "Paginated initial bootstrap, incremental delta pull, idempotent batch push, and sync status")
public class SyncController {

    private final SyncService syncService;

    public SyncController(SyncService syncService) {
        this.syncService = syncService;
    }

    @GetMapping("/status")
    @Operation(summary = "Get current server synchronization cursor for authenticated user")
    public ResponseEntity<SyncStatusResponse> getStatus() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(syncService.getStatus(userId));
    }

    @GetMapping("/bootstrap")
    @Operation(summary = "Download priority data or cursor-paginated historical batches for IndexedDB initialization")
    public ResponseEntity<SyncBootstrapResponse> bootstrap(
            @RequestParam(defaultValue = "PRIORITY") String phase,
            @RequestParam(required = false) SyncModule module,
            @RequestParam(required = false) Long afterId,
            @RequestParam(defaultValue = "500") Integer limit
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(syncService.bootstrap(userId, phase, module, afterId, limit));
    }

    @GetMapping("/pull")
    @Operation(summary = "Fetch incremental creates, updates, and deletion tombstones since a client cursor")
    public ResponseEntity<SyncPullResponse> pull(
            @RequestParam(defaultValue = "0") Long since,
            @RequestParam(defaultValue = "500") Integer limit
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(syncService.pull(userId, since, limit));
    }

    @PostMapping("/push")
    @Operation(summary = "Idempotently push ordered offline client operations through authoritative domain services")
    public ResponseEntity<SyncPushResponse> push(@Valid @RequestBody SyncPushRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(syncService.push(userId, request));
    }
}
