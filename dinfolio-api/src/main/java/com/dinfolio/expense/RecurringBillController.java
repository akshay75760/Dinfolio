package com.dinfolio.expense;

import com.dinfolio.config.SecurityUtil;
import com.dinfolio.expense.dto.CreateRecurringBillRequest;
import com.dinfolio.expense.dto.ExpenseDto;
import com.dinfolio.expense.dto.RecurringBillDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/recurring-bills")
@Tag(name = "Recurring Bills", description = "Manage fixed monthly bills and 1-tap log them into expenses")
public class RecurringBillController {

    private final RecurringBillService recurringBillService;

    public RecurringBillController(RecurringBillService recurringBillService) {
        this.recurringBillService = recurringBillService;
    }

    @GetMapping
    @Operation(summary = "List recurring bills with logged status for a month")
    public ResponseEntity<List<RecurringBillDto>> getBills(@RequestParam(required = false) String month) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(recurringBillService.getBills(userId, month));
    }

    @PostMapping
    @Operation(summary = "Create a recurring monthly bill")
    public ResponseEntity<RecurringBillDto> createBill(@Valid @RequestBody CreateRecurringBillRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(recurringBillService.createBill(userId, request));
    }

    @PostMapping("/{id}/log")
    @Operation(summary = "Log a recurring bill into expenses for the specified month")
    public ResponseEntity<ExpenseDto> logBill(
            @PathVariable Long id,
            @RequestParam(required = false) String month
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(recurringBillService.logBillForMonth(userId, id, month));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a recurring bill")
    public ResponseEntity<Void> deleteBill(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        recurringBillService.deleteBill(userId, id);
        return ResponseEntity.noContent().build();
    }
}
