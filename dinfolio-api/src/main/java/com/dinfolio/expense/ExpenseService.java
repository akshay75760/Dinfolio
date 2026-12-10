package com.dinfolio.expense;

import com.dinfolio.common.DateUtil;
import com.dinfolio.expense.dto.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@Service
public class ExpenseService {

    private final ExpenseRepository expenseRepository;
    private final MonthlyBudgetRepository monthlyBudgetRepository;

    public ExpenseService(ExpenseRepository expenseRepository, MonthlyBudgetRepository monthlyBudgetRepository) {
        this.expenseRepository = expenseRepository;
        this.monthlyBudgetRepository = monthlyBudgetRepository;
    }

    @Transactional
    public ExpenseDto createExpense(Long userId, CreateExpenseRequest request) {
        LocalDate spentDate = request.spentDate() != null ? request.spentDate() : DateUtil.todayIst();
        String normalizedCat = request.category().trim().toUpperCase();

        Expense expense = new Expense(
                userId,
                request.amount(),
                normalizedCat,
                request.paymentMode(),
                request.note() != null ? request.note().trim() : null,
                spentDate
        );

        expense = expenseRepository.save(expense);
        return toDto(expense);
    }

    @Transactional
    public ExpenseDto updateExpense(Long userId, Long expenseId, UpdateExpenseRequest request) {
        Expense expense = expenseRepository.findByIdAndUserId(expenseId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Expense not found or access denied"));

        expense.setAmount(request.amount());
        expense.setCategory(request.category().trim().toUpperCase());
        expense.setPaymentMode(request.paymentMode());
        expense.setNote(request.note() != null ? request.note().trim() : null);
        expense.setSpentDate(request.spentDate());

        expense = expenseRepository.save(expense);
        return toDto(expense);
    }

    @Transactional
    public void deleteExpense(Long userId, Long expenseId) {
        Expense expense = expenseRepository.findByIdAndUserId(expenseId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Expense not found or access denied"));
        expenseRepository.delete(expense);
    }

    @Transactional(readOnly = true)
    public ExpenseListResponse getExpenses(
            Long userId,
            String month,
            String category,
            PaymentMode paymentMode
    ) {
        YearMonth ym = DateUtil.parseYearMonth(month);
        LocalDate start = ym.atDay(1);
        LocalDate end = ym.atEndOfMonth();
        LocalDate today = DateUtil.todayIst();
        LocalDate weekStart = DateUtil.currentWeekMonday();
        LocalDate weekEnd = weekStart.plusDays(6);

        String normalizedCat = (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category.trim()))
                ? category.trim().toUpperCase()
                : null;

        List<ExpenseDto> items = expenseRepository.findFilteredExpenses(userId, start, end, normalizedCat, paymentMode)
                .stream()
                .map(this::toDto)
                .toList();

        BigDecimal overallMonthTotal = expenseRepository.sumAmountByDateRange(userId, start, end);
        BigDecimal todayTotal = expenseRepository.sumAmountByDateAndCategory(userId, today, normalizedCat);
        BigDecimal weekTotal = expenseRepository.sumAmountByDateRangeAndCategory(userId, weekStart, weekEnd, normalizedCat);
        BigDecimal monthTotal = (normalizedCat == null)
                ? overallMonthTotal
                : expenseRepository.sumAmountByDateRangeAndCategory(userId, start, end, normalizedCat);

        BigDecimal monthlyBudget = monthlyBudgetRepository
                .findByUserIdAndBudgetMonth(userId, ym.toString())
                .map(MonthlyBudget::getAmount)
                .orElse(BigDecimal.ZERO);

        double budgetUsedPct = 0.0;
        if (monthlyBudget.compareTo(BigDecimal.ZERO) > 0) {
            budgetUsedPct = overallMonthTotal.divide(monthlyBudget, 4, RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100))
                    .doubleValue();
        }

        return new ExpenseListResponse(todayTotal, weekTotal, monthTotal, overallMonthTotal, monthlyBudget, budgetUsedPct, items);
    }

    public ExpenseDto toDto(Expense expense) {
        return new ExpenseDto(
                expense.getId(),
                expense.getAmount(),
                expense.getCategory(),
                expense.getPaymentMode(),
                expense.getNote(),
                expense.getSpentDate(),
                expense.getCreatedAt()
        );
    }
}
