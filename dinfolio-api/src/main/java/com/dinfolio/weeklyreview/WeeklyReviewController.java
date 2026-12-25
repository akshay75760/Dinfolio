package com.dinfolio.weeklyreview;

import com.dinfolio.config.SecurityUtil;
import com.dinfolio.weeklyreview.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/v1/weekly-review")
@Tag(name = "Weekly Life Report & Review", description = "Dynamic weekly performance report, personal weekly reflection, and CSV export")
public class WeeklyReviewController {

    private final WeeklyLifeReportService reportService;

    public WeeklyReviewController(WeeklyLifeReportService reportService) {
        this.reportService = reportService;
    }

    @GetMapping
    @Operation(summary = "Get aggregated weekly life report and saved personal review for a week")
    public ResponseEntity<WeeklyReviewOverviewResponse> getOverview(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate weekStart
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(reportService.getOverview(userId, weekStart));
    }

    @PutMapping("/reflection")
    @Operation(summary = "Create or update personal weekly review reflection")
    public ResponseEntity<WeeklyReviewDto> saveReview(@Valid @RequestBody SaveWeeklyReviewRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(reportService.saveReview(userId, request));
    }

    @GetMapping("/history")
    @Operation(summary = "List previous saved weekly personal reviews")
    public ResponseEntity<List<WeeklyReviewDto>> getHistory() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(reportService.getReviewHistory(userId));
    }

    @GetMapping("/export")
    @Operation(summary = "Download weekly report and reflection as CSV")
    public ResponseEntity<byte[]> exportCsv(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate weekStart
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        byte[] csvData = reportService.exportWeeklyReportCsv(userId, weekStart);
        String filename = "dinfolio_weekly_report_" + (weekStart != null ? weekStart : "current") + ".csv";

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csvData);
    }
}
