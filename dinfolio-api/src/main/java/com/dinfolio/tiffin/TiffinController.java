package com.dinfolio.tiffin;

import com.dinfolio.config.SecurityUtil;
import com.dinfolio.tiffin.dto.MonthlyTiffinResponse;
import com.dinfolio.tiffin.dto.TiffinDayDto;
import com.dinfolio.tiffin.dto.ToggleTiffinRequest;
import com.dinfolio.tiffin.dto.UpdateTiffinRateRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/tiffin")
@Tag(name = "Tiffin", description = "Monthly lunch and dinner tiffin tracking from 1st to last day of month")
public class TiffinController {

    private final TiffinService tiffinService;

    public TiffinController(TiffinService tiffinService) {
        this.tiffinService = tiffinService;
    }

    @GetMapping
    @Operation(summary = "Get monthly tiffin calendar from 1st to last day of month")
    public ResponseEntity<MonthlyTiffinResponse> getMonthlyTiffin(
            @RequestParam(required = false) String month
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(tiffinService.getMonthlyTiffin(userId, month));
    }

    @PutMapping("/toggle")
    @Operation(summary = "Mark or unmark lunch/dinner tiffin and received time for a date")
    public ResponseEntity<TiffinDayDto> toggleMeal(@Valid @RequestBody ToggleTiffinRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(tiffinService.toggleMeal(userId, request));
    }

    @PatchMapping("/rate")
    @Operation(summary = "Update per-meal tiffin rate")
    public ResponseEntity<Map<String, BigDecimal>> updateRate(@Valid @RequestBody UpdateTiffinRateRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        BigDecimal updated = tiffinService.updateRate(userId, request.rate());
        return ResponseEntity.ok(Map.of("mealRate", updated));
    }

    @GetMapping("/export")
    @Operation(summary = "Export monthly tiffin register as CSV")
    public ResponseEntity<byte[]> exportCsv(@RequestParam(required = false) String month) {
        Long userId = SecurityUtil.getCurrentUserId();
        byte[] csvBytes = tiffinService.exportMonthlyTiffinCsv(userId, month);
        String fileMonth = (month != null && !month.isBlank()) ? month : "current";
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"dinfolio_tiffin_" + fileMonth + ".csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csvBytes);
    }
}
