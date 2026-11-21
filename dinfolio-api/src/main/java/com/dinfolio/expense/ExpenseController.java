package com.dinfolio.expense;

import com.dinfolio.config.SecurityUtil;
import com.dinfolio.expense.dto.CreateExpenseRequest;
import com.dinfolio.expense.dto.ExpenseDto;
import com.dinfolio.expense.dto.ExpenseListResponse;
import com.dinfolio.expense.dto.UpdateExpenseRequest;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/expenses")
@Tag(name = "Expenses", description = "Track daily expenses, filter by month/category/payment-mode, and monitor monthly budget")
public class ExpenseController {

    private final ExpenseService expenseService;

    public ExpenseController(ExpenseService expenseService) {
        this.expenseService = expenseService;
    }

    @GetMapping
    @Operation(summary = "Get filtered expenses for a month with today & month totals and budget progress")
    public ResponseEntity<ExpenseListResponse> getExpenses(
            @RequestParam(required = false) String month,
            @RequestParam(required = false) Category category,
            @RequestParam(required = false) PaymentMode paymentMode
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(expenseService.getExpenses(userId, month, category, paymentMode));
    }

    @PostMapping
    @Operation(summary = "Log a new daily expense")
    public ResponseEntity<ExpenseDto> createExpense(@Valid @RequestBody CreateExpenseRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        ExpenseDto created = expenseService.createExpense(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an existing expense entry")
    public ResponseEntity<ExpenseDto> updateExpense(
            @PathVariable Long id,
            @Valid @RequestBody UpdateExpenseRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(expenseService.updateExpense(userId, id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete an expense entry")
    public ResponseEntity<Void> deleteExpense(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        expenseService.deleteExpense(userId, id);
        return ResponseEntity.noContent().build();
    }
}
