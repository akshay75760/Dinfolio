package com.dinfolio.savings;

import com.dinfolio.config.SecurityUtil;
import com.dinfolio.savings.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/savings-goals")
@Tag(name = "Savings Goals", description = "Track savings targets, contributions, withdrawals, and goal history")
public class SavingsGoalController {

    private final SavingsGoalService savingsGoalService;

    public SavingsGoalController(SavingsGoalService savingsGoalService) {
        this.savingsGoalService = savingsGoalService;
    }

    @GetMapping
    @Operation(summary = "Get savings goals dashboard totals and contribution/withdrawal history")
    public ResponseEntity<SavingsDashboardResponse> getDashboard() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(savingsGoalService.getDashboard(userId));
    }

    @PostMapping
    @Operation(summary = "Create a new savings goal")
    public ResponseEntity<SavingsGoalDto> createGoal(@Valid @RequestBody CreateSavingsGoalRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(savingsGoalService.createGoal(userId, request));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an existing savings goal")
    public ResponseEntity<SavingsGoalDto> updateGoal(
            @PathVariable Long id,
            @Valid @RequestBody UpdateSavingsGoalRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(savingsGoalService.updateGoal(userId, id, request));
    }

    @PatchMapping("/{id}/archive")
    @Operation(summary = "Archive or unarchive a savings goal")
    public ResponseEntity<SavingsGoalDto> toggleArchive(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(savingsGoalService.toggleArchive(userId, id));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete a savings goal and all of its transactions")
    public ResponseEntity<Void> deleteGoal(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        savingsGoalService.deleteGoal(userId, id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/contributions")
    @Operation(summary = "Add a savings contribution to a goal")
    public ResponseEntity<SavingsGoalDto> addContribution(
            @PathVariable Long id,
            @Valid @RequestBody SavingsTransactionRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(savingsGoalService.addContribution(userId, id, request));
    }

    @PostMapping("/{id}/withdrawals")
    @Operation(summary = "Withdraw funds from a savings goal")
    public ResponseEntity<SavingsGoalDto> withdraw(
            @PathVariable Long id,
            @Valid @RequestBody SavingsTransactionRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(savingsGoalService.withdraw(userId, id, request));
    }

    @PutMapping("/transactions/{txId}")
    @Operation(summary = "Update an existing contribution or withdrawal record")
    public ResponseEntity<SavingsGoalDto> updateTransaction(
            @PathVariable Long txId,
            @Valid @RequestBody SavingsTransactionRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(savingsGoalService.updateTransaction(userId, txId, request));
    }

    @DeleteMapping("/transactions/{txId}")
    @Operation(summary = "Delete a contribution or withdrawal record")
    public ResponseEntity<SavingsGoalDto> deleteTransaction(@PathVariable Long txId) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(savingsGoalService.deleteTransaction(userId, txId));
    }
}
