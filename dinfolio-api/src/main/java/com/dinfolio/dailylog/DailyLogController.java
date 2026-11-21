package com.dinfolio.dailylog;

import com.dinfolio.config.SecurityUtil;
import com.dinfolio.dailylog.dto.CreateDailyLogRequest;
import com.dinfolio.dailylog.dto.DailyLogDto;
import com.dinfolio.dailylog.dto.UpdateDailyLogRequest;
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
@RequestMapping("/api/v1/logs")
@Tag(name = "Daily Activity Log", description = "Lightweight journal of what you accomplished today")
public class DailyLogController {

    private final DailyLogService dailyLogService;

    public DailyLogController(DailyLogService dailyLogService) {
        this.dailyLogService = dailyLogService;
    }

    @GetMapping
    @Operation(summary = "Get chronological accomplishment entries for a specific day")
    public ResponseEntity<List<DailyLogDto>> getLogs(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate date
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(dailyLogService.getLogsByDate(userId, date));
    }

    @PostMapping
    @Operation(summary = "Quick-add a daily accomplishment log")
    public ResponseEntity<DailyLogDto> createLog(@Valid @RequestBody CreateDailyLogRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        DailyLogDto created = dailyLogService.createLog(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an existing daily log entry")
    public ResponseEntity<DailyLogDto> updateLog(
            @PathVariable Long id,
            @Valid @RequestBody UpdateDailyLogRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(dailyLogService.updateLog(userId, id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a daily log entry")
    public ResponseEntity<Void> deleteLog(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        dailyLogService.deleteLog(userId, id);
        return ResponseEntity.noContent().build();
    }
}
