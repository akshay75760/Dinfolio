package com.dinfolio.expense;

import com.dinfolio.common.DateUtil;
import com.dinfolio.expense.dto.CreateRecurringBillRequest;
import com.dinfolio.expense.dto.ExpenseDto;
import com.dinfolio.expense.dto.RecurringBillDto;
import com.dinfolio.sync.SyncChangeRecorder;
import com.dinfolio.sync.SyncModule;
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
    private final SyncChangeRecorder syncChangeRecorder;

    public RecurringBillService(
            RecurringBillRepository recurringBillRepository,
            ExpenseRepository expenseRepository,
            ExpenseService expenseService,
            SyncChangeRecorder syncChangeRecorder
    ) {
        this.recurringBillRepository = recurringBillRepository;
        this.expenseRepository = expenseRepository;
        this.expenseService = expenseService;
        this.syncChangeRecorder = syncChangeRecorder;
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
        syncChangeRecorder.recordUpsert(userId, SyncModule.RECURRING_BILL, bill.getId(), bill.getVersion());
        String currentMonth = DateUtil.currentYearMonth().toString();
        return toDto(bill, currentMonth);
    }

    @Transactional
    public void deleteBill(Long userId, Long id) {
        RecurringBill bill = recurringBillRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new IllegalArgumentException("Recurring bill not found"));
        Long ver = bill.getVersion();
        recurringBillRepository.delete(bill);
        syncChangeRecorder.recordDelete(userId, SyncModule.RECURRING_BILL, id, ver);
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
        syncChangeRecorder.recordUpsert(userId, SyncModule.EXPENSE, expense.getId(), expense.getVersion());

        bill.setLastLoggedMonth(ym.toString());
        bill.bumpVersion();
        bill = recurringBillRepository.save(bill);
        syncChangeRecorder.recordUpsert(userId, SyncModule.RECURRING_BILL, bill.getId(), bill.getVersion());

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
