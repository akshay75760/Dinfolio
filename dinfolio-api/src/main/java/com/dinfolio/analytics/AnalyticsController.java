package com.dinfolio.analytics;

import com.dinfolio.analytics.dto.AnalyticsOverviewResponse;
import com.dinfolio.analytics.dto.FinancialForecastResponse;
import com.dinfolio.analytics.dto.ForecastSimulationRequest;
import com.dinfolio.config.SecurityUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/analytics")
@Tag(name = "Analytics & Backup", description = "4 core chart datasets, month-over-month comparisons, and CSV data export")
public class AnalyticsController {

    private final AnalyticsService analyticsService;
    private final FinancialForecastService forecastService;

    public AnalyticsController(AnalyticsService analyticsService, FinancialForecastService forecastService) {
        this.analyticsService = analyticsService;
        this.forecastService = forecastService;
    }

    @GetMapping("/overview")
    @Operation(summary = "Get aggregated datasets for all 4 self-improvement charts + streaks + MoM pulse")
    public ResponseEntity<AnalyticsOverviewResponse> getOverview(
            @RequestParam(required = false) String month
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(analyticsService.getOverview(userId, month));
    }

    @GetMapping("/forecast")
    @Operation(summary = "Get rule-based month-end financial forecast without mutating stored data")
    public ResponseEntity<FinancialForecastResponse> getForecast(
            @RequestParam(required = false) String month
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(forecastService.getForecast(userId, month));
    }

    @PostMapping("/forecast/simulate")
    @Operation(summary = "Simulate month-end financial forecast scenarios in-memory")
    public ResponseEntity<FinancialForecastResponse> simulateForecast(
            @Valid @RequestBody ForecastSimulationRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(forecastService.simulateForecast(userId, request));
    }

    @GetMapping("/export")
    @Operation(summary = "Download monthly expenses as a streaming CSV file")
    public ResponseEntity<byte[]> exportMonthlyCsv(
            @RequestParam(required = false) String month
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        byte[] csvData = analyticsService.exportMonthlyExpensesCsv(userId, month);
        String filename = "dinfolio_expenses_" + (month != null ? month : "current") + ".csv";

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csvData);
    }
}
