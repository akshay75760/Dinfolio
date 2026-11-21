package com.dinfolio.target;

import com.dinfolio.config.SecurityUtil;
import com.dinfolio.target.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/targets")
@Tag(name = "Daily Targets", description = "Enforce 3–5 daily minimal habits with streak tracking, frequency scheduling, and idempotent toggle")
public class TargetController {

    private final TargetService targetService;

    public TargetController(TargetService targetService) {
        this.targetService = targetService;
    }

    @GetMapping("/today")
    @Operation(summary = "Get daily habits merged with today's completion state, completion percentage, and streaks")
    public ResponseEntity<TodayTargetsResponse> getTodayTargets(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(targetService.getTodayTargets(userId, date));
    }

    @GetMapping
    @Operation(summary = "List master habit definitions for management")
    public ResponseEntity<List<DailyTargetDto>> getAllTargets(
            @RequestParam(defaultValue = "true") boolean includeArchived
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(targetService.getAllTargets(userId, includeArchived));
    }

    @PostMapping
    @Operation(summary = "Add a new daily minimal target habit with frequency or specific days of week")
    public ResponseEntity<DailyTargetDto> createTarget(@Valid @RequestBody CreateTargetRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        DailyTargetDto created = targetService.createTarget(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an existing daily target habit")
    public ResponseEntity<DailyTargetDto> updateTarget(
            @PathVariable Long id,
            @Valid @RequestBody UpdateTargetRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(targetService.updateTarget(userId, id, request));
    }

    @PatchMapping("/{id}/archive")
    @Operation(summary = "Toggle soft-archive status without deleting historical habit stats")
    public ResponseEntity<DailyTargetDto> toggleArchive(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(targetService.toggleArchiveTarget(userId, id));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Permanently delete a habit definition and its completion history")
    public ResponseEntity<Void> deleteTarget(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        targetService.deleteTarget(userId, id);
        return ResponseEntity.noContent().build();
    }

    @PutMapping("/{id}/toggle")
    @Operation(summary = "Idempotent check-off toggle for a target on a specific date")
    public ResponseEntity<TodayTargetItemDto> toggleCompletion(
            @PathVariable Long id,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(targetService.toggleCompletion(userId, id, date));
    }
}
