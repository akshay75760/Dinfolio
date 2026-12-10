package com.dinfolio.dues;

import com.dinfolio.config.SecurityUtil;
import com.dinfolio.dues.dto.*;
import com.dinfolio.expense.PaymentMode;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/dues")
@Tag(name = "Dues", description = "Track To Pay and To Receive dues with partial repayments (isolated from expenses)")
public class DueController {

    private final DueService dueService;

    public DueController(DueService dueService) {
        this.dueService = dueService;
    }

    @GetMapping
    @Operation(summary = "Get dues dashboard totals, status, and repayment history")
    public ResponseEntity<DuesDashboardResponse> getDashboard() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(dueService.getDuesDashboard(userId));
    }

    @PostMapping
    @Operation(summary = "Create a new To Pay or To Receive entry")
    public ResponseEntity<DueEntryDto> createDue(@Valid @RequestBody CreateDueRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(dueService.createDue(userId, request));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an existing due entry")
    public ResponseEntity<DueEntryDto> updateDue(
            @PathVariable Long id,
            @Valid @RequestBody UpdateDueRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(dueService.updateDue(userId, id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a due entry and its repayment history")
    public ResponseEntity<Void> deleteDue(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        dueService.deleteDue(userId, id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/repayments")
    @Operation(summary = "Record a partial or full repayment")
    public ResponseEntity<DueEntryDto> addRepayment(
            @PathVariable Long id,
            @Valid @RequestBody RepaymentRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(dueService.addRepayment(userId, id, request));
    }

    @PostMapping("/{id}/add-amount")
    @Operation(summary = "Add an additional amount to an existing due entry")
    public ResponseEntity<DueEntryDto> addAmount(
            @PathVariable Long id,
            @Valid @RequestBody RepaymentRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(dueService.addAmount(userId, id, request));
    }

    @PostMapping("/{id}/settle")
    @Operation(summary = "Settle remaining balance in full")
    public ResponseEntity<DueEntryDto> settleFull(
            @PathVariable Long id,
            @RequestParam(required = false) PaymentMode paymentMode
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(dueService.settleFull(userId, id, paymentMode));
    }

    @PutMapping("/repayments/{repaymentId}")
    @Operation(summary = "Edit an individual repayment record")
    public ResponseEntity<DueEntryDto> updateRepayment(
            @PathVariable Long repaymentId,
            @Valid @RequestBody RepaymentRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(dueService.updateRepayment(userId, repaymentId, request));
    }

    @DeleteMapping("/repayments/{repaymentId}")
    @Operation(summary = "Delete an individual repayment record")
    public ResponseEntity<DueEntryDto> deleteRepayment(@PathVariable Long repaymentId) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(dueService.deleteRepayment(userId, repaymentId));
    }
}
