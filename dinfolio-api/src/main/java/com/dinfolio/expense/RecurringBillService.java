package com.dinfolio.expense;

import com.dinfolio.common.DateUtil;
import com.dinfolio.expense.dto.CreateRecurringBillRequest;
import com.dinfolio.expense.dto.ExpenseDto;
import com.dinfolio.expense.dto.RecurringBillDto;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.YearMonth;
import java.util.List;

@Service
public class RecurringBillService {

    private final RecurringBillRepository recurringBillRepository;
    private final ExpenseRepository expenseRepository;
    private final ExpenseService expenseService;

    public RecurringBillService(
            RecurringBillRepository recurringBillRepository,
            ExpenseRepository expenseRepository,
            ExpenseService expenseService
    ) {
        this.recurringBillRepository = recurringBillRepository;
        this.expenseRepository = expenseRepository;
        this.expenseService = expenseService;
    }

    @Transactional(readOnly = true)
    public List<RecurringBillDto> getBills(Long userId, String month) {
        String targetMonth = DateUtil.parseYearMonth(month).toString();
        return recurringBillRepository.findByUserIdOrderByDueDayAscIdAsc(userId)
                .stream()
                .map(b -> toDto(b, targetMonth))
                .toList();
    }

    @Transactional
    public RecurringBillDto createBill(Long userId, CreateRecurringBillRequest request) {
        int dueDay = request.dueDay() != null ? request.dueDay() : 1;
        RecurringBill bill = new RecurringBill(
                userId,
                request.title().trim(),
                request.amount(),
                request.category().trim().toUpperCase(),
                request.paymentMode(),
                dueDay
        );
        bill = recurringBillRepository.save(bill);
        String currentMonth = DateUtil.currentYearMonth().toString();
        return toDto(bill, currentMonth);
    }

    @Transactional
    public void deleteBill(Long userId, Long id) {
        RecurringBill bill = recurringBillRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new IllegalArgumentException("Recurring bill not found"));
        recurringBillRepository.delete(bill);
    }

    @Transactional
    public ExpenseDto logBillForMonth(Long userId, Long id, String month) {
        RecurringBill bill = recurringBillRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new IllegalArgumentException("Recurring bill not found"));

        YearMonth ym = DateUtil.parseYearMonth(month);
        LocalDate spentDate = DateUtil.todayIst();
        if (!YearMonth.from(spentDate).equals(ym)) {
            int day = Math.min(bill.getDueDay(), ym.lengthOfMonth());
            spentDate = ym.atDay(day);
        }

        Expense expense = new Expense(
                userId,
                bill.getAmount(),
                bill.getCategory(),
                bill.getPaymentMode(),
                bill.getTitle() + " (Recurring)",
                spentDate
        );
        expense = expenseRepository.save(expense);

        bill.setLastLoggedMonth(ym.toString());
        recurringBillRepository.save(bill);

        return expenseService.toDto(expense);
    }

    private RecurringBillDto toDto(RecurringBill bill, String targetMonth) {
        boolean logged = targetMonth.equals(bill.getLastLoggedMonth());
        return new RecurringBillDto(
                bill.getId(),
                bill.getTitle(),
                bill.getAmount(),
                bill.getCategory(),
                bill.getPaymentMode(),
                bill.getDueDay(),
                bill.getLastLoggedMonth(),
                logged
        );
    }
}
