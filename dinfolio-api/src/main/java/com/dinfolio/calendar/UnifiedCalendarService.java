package com.dinfolio.calendar;

import com.dinfolio.calendar.dto.*;
import com.dinfolio.common.DateUtil;
import com.dinfolio.dailylog.DailyLog;
import com.dinfolio.dailylog.DailyLogRepository;
import com.dinfolio.dues.*;
import com.dinfolio.expense.Expense;
import com.dinfolio.expense.ExpenseRepository;
import com.dinfolio.expense.RecurringBill;
import com.dinfolio.expense.RecurringBillRepository;
import com.dinfolio.learning.LearningStatus;
import com.dinfolio.learning.WeeklyLearningItem;
import com.dinfolio.learning.WeeklyLearningItemRepository;
import com.dinfolio.savings.*;
import com.dinfolio.sync.SyncChangeRecorder;
import com.dinfolio.sync.SyncModule;
import com.dinfolio.target.DailyTarget;
import com.dinfolio.target.DailyTargetRepository;
import com.dinfolio.target.TargetCompletion;
import com.dinfolio.target.TargetCompletionRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class UnifiedCalendarService {

    private final RecurringBillRepository recurringBillRepository;
    private final ExpenseRepository expenseRepository;
    private final EmiPlanRepository emiPlanRepository;
    private final EmiPaymentRepository emiPaymentRepository;
    private final DueEntryRepository dueEntryRepository;
    private final DueRepaymentRepository dueRepaymentRepository;
    private final DailyTargetRepository targetRepository;
    private final TargetCompletionRepository completionRepository;
    private final WeeklyLearningItemRepository learningRepository;
    private final SavingsGoalRepository savingsGoalRepository;
    private final SavingsTransactionRepository savingsTransactionRepository;
    private final DailyLogRepository dailyLogRepository;
    private final CalendarEventRepository calendarEventRepository;
    private final SyncChangeRecorder syncChangeRecorder;

    public UnifiedCalendarService(
            RecurringBillRepository recurringBillRepository,
            ExpenseRepository expenseRepository,
            EmiPlanRepository emiPlanRepository,
            EmiPaymentRepository emiPaymentRepository,
            DueEntryRepository dueEntryRepository,
            DueRepaymentRepository dueRepaymentRepository,
            DailyTargetRepository targetRepository,
            TargetCompletionRepository completionRepository,
            WeeklyLearningItemRepository learningRepository,
            SavingsGoalRepository savingsGoalRepository,
            SavingsTransactionRepository savingsTransactionRepository,
            DailyLogRepository dailyLogRepository,
            CalendarEventRepository calendarEventRepository,
            SyncChangeRecorder syncChangeRecorder
    ) {
        this.recurringBillRepository = recurringBillRepository;
        this.expenseRepository = expenseRepository;
        this.emiPlanRepository = emiPlanRepository;
        this.emiPaymentRepository = emiPaymentRepository;
        this.dueEntryRepository = dueEntryRepository;
        this.dueRepaymentRepository = dueRepaymentRepository;
        this.targetRepository = targetRepository;
        this.completionRepository = completionRepository;
        this.learningRepository = learningRepository;
        this.savingsGoalRepository = savingsGoalRepository;
        this.savingsTransactionRepository = savingsTransactionRepository;
        this.dailyLogRepository = dailyLogRepository;
        this.calendarEventRepository = calendarEventRepository;
        this.syncChangeRecorder = syncChangeRecorder;
    }

    @Transactional(readOnly = true)
    public CalendarEventsResponse getEvents(
            Long userId,
            LocalDate startDateInput,
            LocalDate endDateInput,
            Set<CalendarSourceModule> filterTypes
    ) {
        return getEvents(userId, startDateInput, endDateInput, filterTypes, DateUtil.todayIst());
    }

    @Transactional(readOnly = true)
    public CalendarEventsResponse getEvents(
            Long userId,
            LocalDate startDateInput,
            LocalDate endDateInput,
            Set<CalendarSourceModule> filterTypes,
            LocalDate todayIst
    ) {
        LocalDate refToday = todayIst != null ? todayIst : DateUtil.todayIst();
        YearMonth defaultYm = YearMonth.from(refToday);
        LocalDate startDate = startDateInput != null ? startDateInput : defaultYm.atDay(1);
        LocalDate endDate = endDateInput != null ? endDateInput : defaultYm.atEndOfMonth();

        if (endDate.isBefore(startDate)) {
            throw new IllegalArgumentException("Calendar endDate cannot be before startDate");
        }

        EnumSet<CalendarSourceModule> activeTypes = (filterTypes == null || filterTypes.isEmpty())
                ? EnumSet.allOf(CalendarSourceModule.class)
                : EnumSet.copyOf(filterTypes);

        List<CalendarEventDto> events = new ArrayList<>();

        if (activeTypes.contains(CalendarSourceModule.RECURRING_BILL)) {
            collectRecurringBills(userId, startDate, endDate, refToday, events);
        }
        if (activeTypes.contains(CalendarSourceModule.EMI)) {
            collectEmiEvents(userId, startDate, endDate, refToday, events);
        }
        if (activeTypes.contains(CalendarSourceModule.DUE)) {
            collectDueEvents(userId, startDate, endDate, refToday, events);
        }
        if (activeTypes.contains(CalendarSourceModule.HABIT)) {
            collectHabitEvents(userId, startDate, endDate, refToday, events);
        }
        if (activeTypes.contains(CalendarSourceModule.LEARNING)) {
            collectLearningEvents(userId, startDate, endDate, refToday, events);
        }
        if (activeTypes.contains(CalendarSourceModule.SAVINGS)) {
            collectSavingsDeadlineEvents(userId, startDate, endDate, refToday, events);
        }
        if (activeTypes.contains(CalendarSourceModule.DAILY_LOG)) {
            collectDailyLogEvents(userId, startDate, endDate, events);
        }
        if (activeTypes.contains(CalendarSourceModule.PERSONAL)) {
            collectPersonalEvents(userId, startDate, endDate, refToday, events);
        }

        events.sort(Comparator.comparing(CalendarEventDto::startDate)
                .thenComparing(e -> e.startTime() != null ? e.startTime() : "")
                .thenComparing(e -> e.sourceModule().name())
                .thenComparing(CalendarEventDto::title, String.CASE_INSENSITIVE_ORDER));

        Map<CalendarSourceModule, Long> counts = new EnumMap<>(CalendarSourceModule.class);
        for (CalendarSourceModule module : CalendarSourceModule.values()) {
            counts.put(module, 0L);
        }
        for (CalendarEventDto ev : events) {
            counts.merge(ev.sourceModule(), 1L, Long::sum);
        }

        return new CalendarEventsResponse(startDate, endDate, events, counts);
    }

    @Transactional(readOnly = true)
    public List<CalendarEventDto> getImportantUpcomingEvents(Long userId, LocalDate todayIst) {
        LocalDate refToday = todayIst != null ? todayIst : DateUtil.todayIst();
        LocalDate windowStart = refToday.withDayOfMonth(1).isBefore(refToday.minusDays(7))
                ? refToday.minusDays(7)
                : refToday.withDayOfMonth(1);
        LocalDate windowEnd = refToday.plusDays(7);

        EnumSet<CalendarSourceModule> importantModules = EnumSet.of(
                CalendarSourceModule.RECURRING_BILL,
                CalendarSourceModule.EMI,
                CalendarSourceModule.DUE,
                CalendarSourceModule.LEARNING,
                CalendarSourceModule.SAVINGS,
                CalendarSourceModule.PERSONAL
        );

        CalendarEventsResponse all = getEvents(userId, windowStart, windowEnd, importantModules, refToday);
        return all.events().stream()
                .filter(e -> !e.completed())
                .filter(e -> e.status() == CalendarEventStatus.OVERDUE
                        || (!e.startDate().isBefore(refToday) && !e.startDate().isAfter(windowEnd)))
                .sorted(Comparator.comparing((CalendarEventDto e) -> e.status() == CalendarEventStatus.OVERDUE ? 0 : 1)
                        .thenComparing(CalendarEventDto::startDate))
                .limit(8)
                .toList();
    }

    @Transactional
    public CalendarEventDto createPersonalEvent(Long userId, CreateCalendarEventRequest request) {
        LocalDate start = request.startDate();
        LocalDate end = request.endDate() != null ? request.endDate() : start;
        if (end.isBefore(start)) {
            throw new IllegalArgumentException("Event end date cannot be before start date");
        }
        CalendarEvent event = new CalendarEvent(
                userId,
                request.title().trim(),
                trimToNull(request.description()),
                start,
                trimToNull(request.startTime()),
                end,
                trimToNull(request.endTime()),
                normalizeCategory(request.category())
        );
        event = calendarEventRepository.save(event);
        syncChangeRecorder.recordUpsert(userId, SyncModule.CALENDAR_EVENT, event.getId(), event.getVersion());
        return toPersonalDto(event, DateUtil.todayIst());
    }

    @Transactional
    public CalendarEventDto updatePersonalEvent(Long userId, Long eventId, UpdateCalendarEventRequest request) {
        CalendarEvent event = calendarEventRepository.findByIdAndUserId(eventId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Calendar event not found"));

        LocalDate start = request.startDate();
        LocalDate end = request.endDate() != null ? request.endDate() : start;
        if (end.isBefore(start)) {
            throw new IllegalArgumentException("Event end date cannot be before start date");
        }

        event.setTitle(request.title().trim());
        event.setDescription(trimToNull(request.description()));
        event.setStartDate(start);
        event.setStartTime(trimToNull(request.startTime()));
        event.setEndDate(end);
        event.setEndTime(trimToNull(request.endTime()));
        event.setCategory(normalizeCategory(request.category()));
        if (request.completed() != null) {
            event.setCompleted(request.completed());
        }
        event.setUpdatedAt(Instant.now());
        event.bumpVersion();

        event = calendarEventRepository.save(event);
        syncChangeRecorder.recordUpsert(userId, SyncModule.CALENDAR_EVENT, event.getId(), event.getVersion());
        return toPersonalDto(event, DateUtil.todayIst());
    }

    @Transactional
    public CalendarEventDto togglePersonalEvent(Long userId, Long eventId) {
        CalendarEvent event = calendarEventRepository.findByIdAndUserId(eventId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Calendar event not found"));
        event.setCompleted(!event.isCompleted());
        event.setUpdatedAt(Instant.now());
        event.bumpVersion();
        event = calendarEventRepository.save(event);
        syncChangeRecorder.recordUpsert(userId, SyncModule.CALENDAR_EVENT, event.getId(), event.getVersion());
        return toPersonalDto(event, DateUtil.todayIst());
    }

    @Transactional
    public void deletePersonalEvent(Long userId, Long eventId) {
        CalendarEvent event = calendarEventRepository.findByIdAndUserId(eventId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Calendar event not found"));
        Long ver = event.getVersion();
        calendarEventRepository.delete(event);
        syncChangeRecorder.recordDelete(userId, SyncModule.CALENDAR_EVENT, eventId, ver);
    }

    private void collectRecurringBills(
            Long userId, LocalDate startDate, LocalDate endDate, LocalDate todayIst, List<CalendarEventDto> out
    ) {
        List<RecurringBill> bills = recurringBillRepository.findByUserIdOrderByDueDayAscIdAsc(userId);
        if (bills.isEmpty()) return;

        YearMonth startYm = YearMonth.from(startDate);
        YearMonth endYm = YearMonth.from(endDate);
        List<Expense> rangeExpenses = expenseRepository.findByUserIdAndSpentDateBetweenOrderBySpentDateDescIdDesc(
                userId, startYm.atDay(1), endYm.atEndOfMonth()
        );

        YearMonth cursor = startYm;
        while (!cursor.isAfter(endYm)) {
            String ymStr = cursor.toString();
            for (RecurringBill bill : bills) {
                int day = Math.min(Math.max(1, bill.getDueDay()), cursor.lengthOfMonth());
                LocalDate dueDate = cursor.atDay(day);
                if (dueDate.isBefore(startDate) || dueDate.isAfter(endDate)) {
                    continue;
                }
                boolean paid = ymStr.equals(bill.getLastLoggedMonth())
                        || isBillMatchedInMonthExpenses(bill, cursor, rangeExpenses);
                CalendarEventStatus status = paid
                        ? CalendarEventStatus.PAID
                        : (dueDate.isBefore(todayIst) ? CalendarEventStatus.OVERDUE : CalendarEventStatus.UPCOMING);

                out.add(new CalendarEventDto(
                        "BILL-" + bill.getId() + "-" + ymStr,
                        bill.getId(),
                        CalendarSourceModule.RECURRING_BILL,
                        bill.getTitle(),
                        "Monthly recurring bill (" + bill.getCategory() + ")",
                        dueDate,
                        null,
                        dueDate,
                        null,
                        bill.getCategory(),
                        status,
                        paid,
                        bill.getAmount(),
                        "/expenses",
                        paid ? CalendarActionType.NONE : CalendarActionType.LOG_BILL,
                        ymStr
                ));
            }
            cursor = cursor.plusMonths(1);
        }
    }

    private void collectEmiEvents(
            Long userId, LocalDate startDate, LocalDate endDate, LocalDate todayIst, List<CalendarEventDto> out
    ) {
        List<EmiPlan> plans = emiPlanRepository.findByUserIdOrderByStartMonthDescIdDesc(userId);
        if (plans.isEmpty()) return;

        Map<Long, Set<String>> paidByEmi = new HashMap<>();
        for (EmiPayment p : emiPaymentRepository.findByUserId(userId)) {
            paidByEmi.computeIfAbsent(p.getEmiId(), k -> new HashSet<>()).add(p.getPaidMonth());
        }

        YearMonth startYm = YearMonth.from(startDate);
        YearMonth endYm = YearMonth.from(endDate);

        YearMonth cursor = startYm;
        while (!cursor.isAfter(endYm)) {
            String ymStr = cursor.toString();
            for (EmiPlan plan : plans) {
                YearMonth planStart = YearMonth.parse(plan.getStartMonth());
                YearMonth planEnd = planStart.plusMonths(plan.getTotalMonths() - 1L);
                if (cursor.isBefore(planStart) || cursor.isAfter(planEnd)) {
                    continue;
                }
                int day = Math.min(Math.max(1, plan.getDueDay()), cursor.lengthOfMonth());
                LocalDate dueDate = cursor.atDay(day);
                if (dueDate.isBefore(startDate) || dueDate.isAfter(endDate)) {
                    continue;
                }
                boolean paid = paidByEmi.getOrDefault(plan.getId(), Set.of()).contains(ymStr);
                CalendarEventStatus status = paid
                        ? CalendarEventStatus.PAID
                        : (dueDate.isBefore(todayIst) ? CalendarEventStatus.OVERDUE : CalendarEventStatus.UPCOMING);

                out.add(new CalendarEventDto(
                        "EMI-" + plan.getId() + "-" + ymStr,
                        plan.getId(),
                        CalendarSourceModule.EMI,
                        plan.getTitle() + " (EMI)",
                        plan.getDescription() != null ? plan.getDescription() : "Monthly EMI installment",
                        dueDate,
                        null,
                        dueDate,
                        null,
                        "EMI",
                        status,
                        paid,
                        plan.getMonthlyAmount(),
                        "/dues",
                        paid ? CalendarActionType.NONE : CalendarActionType.PAY_EMI,
                        ymStr
                ));
            }
            cursor = cursor.plusMonths(1);
        }
    }

    private void collectDueEvents(
            Long userId, LocalDate startDate, LocalDate endDate, LocalDate todayIst, List<CalendarEventDto> out
    ) {
        List<DueEntry> entries = dueEntryRepository.findByUserIdOrderByTransactionDateDescIdDesc(userId);
        if (entries.isEmpty()) return;

        Map<Long, BigDecimal> paidByDue = dueRepaymentRepository.findByUserIdOrderByRepaymentDateDescIdDesc(userId)
                .stream()
                .filter(r -> !"ADDITION".equals(r.getRecordType()))
                .collect(Collectors.groupingBy(
                        DueRepayment::getDueId,
                        Collectors.reducing(BigDecimal.ZERO, DueRepayment::getAmount, BigDecimal::add)
                ));

        for (DueEntry entry : entries) {
            LocalDate dueDate = entry.getDueDate();
            if (dueDate == null || dueDate.isBefore(startDate) || dueDate.isAfter(endDate)) {
                continue;
            }
            BigDecimal paid = paidByDue.getOrDefault(entry.getId(), BigDecimal.ZERO);
            BigDecimal remaining = entry.getAmount().subtract(paid).max(BigDecimal.ZERO);
            boolean settled = remaining.compareTo(BigDecimal.ZERO) <= 0;

            CalendarEventStatus status = settled
                    ? CalendarEventStatus.PAID
                    : (dueDate.isBefore(todayIst) ? CalendarEventStatus.OVERDUE : CalendarEventStatus.UPCOMING);

            String prefix = entry.getType() == DueType.TO_PAY ? "To Pay: " : "To Receive: ";
            out.add(new CalendarEventDto(
                    "DUE-" + entry.getId(),
                    entry.getId(),
                    CalendarSourceModule.DUE,
                    prefix + entry.getPersonName(),
                    entry.getDescription() != null ? entry.getDescription() : "Remaining balance",
                    dueDate,
                    null,
                    dueDate,
                    null,
                    entry.getType().name(),
                    status,
                    settled,
                    settled ? entry.getAmount() : remaining,
                    "/dues",
                    settled ? CalendarActionType.NONE : CalendarActionType.SETTLE_DUE,
                    entry.getPaymentMode().name()
            ));
        }
    }

    private void collectHabitEvents(
            Long userId, LocalDate startDate, LocalDate endDate, LocalDate todayIst, List<CalendarEventDto> out
    ) {
        List<DailyTarget> targets = targetRepository.findByUserIdOrderByIsActiveDescSortOrderAscIdAsc(userId);
        if (targets.isEmpty()) return;

        Map<Long, Set<LocalDate>> completedDatesByTarget = new HashMap<>();
        for (TargetCompletion c : completionRepository.findByUserIdAndIsCompletedTrueAndCompletedDateBetween(userId, startDate, endDate)) {
            completedDatesByTarget.computeIfAbsent(c.getTargetId(), k -> new HashSet<>()).add(c.getCompletedDate());
        }

        LocalDate cursor = startDate;
        while (!cursor.isAfter(endDate)) {
            for (DailyTarget target : targets) {
                boolean done = completedDatesByTarget.getOrDefault(target.getId(), Set.of()).contains(cursor);
                boolean scheduled = (target.isActive() && target.isScheduledFor(cursor)) || done;
                if (!scheduled) {
                    continue;
                }
                CalendarEventStatus status = done
                        ? CalendarEventStatus.COMPLETED
                        : (cursor.isBefore(todayIst) ? CalendarEventStatus.OVERDUE : CalendarEventStatus.UPCOMING);

                out.add(new CalendarEventDto(
                        "HABIT-" + target.getId() + "-" + cursor,
                        target.getId(),
                        CalendarSourceModule.HABIT,
                        target.getTitle(),
                        "Daily habit check-off",
                        cursor,
                        null,
                        cursor,
                        null,
                        target.getCategory() != null ? target.getCategory() : "HABIT",
                        status,
                        done,
                        null,
                        "/targets",
                        CalendarActionType.TOGGLE_HABIT,
                        cursor.toString()
                ));
            }
            cursor = cursor.plusDays(1);
        }
    }

    private void collectLearningEvents(
            Long userId, LocalDate startDate, LocalDate endDate, LocalDate todayIst, List<CalendarEventDto> out
    ) {
        LocalDate minWeekStart = DateUtil.toWeekMonday(startDate);
        List<WeeklyLearningItem> items = learningRepository
                .findByUserIdAndWeekStartDateBetweenOrderByWeekStartDateAscIdAsc(userId, minWeekStart, endDate);

        for (WeeklyLearningItem item : items) {
            LocalDate weekStart = item.getWeekStartDate();
            LocalDate weekEnd = weekStart.plusDays(6); // Sunday deadline
            if (weekEnd.isBefore(startDate) || weekStart.isAfter(endDate)) {
                continue;
            }
            boolean done = item.getStatus() == LearningStatus.DONE || item.getCompletedUnits() >= item.getTargetUnits();
            CalendarEventStatus status = done
                    ? CalendarEventStatus.COMPLETED
                    : (weekEnd.isBefore(todayIst) ? CalendarEventStatus.OVERDUE : CalendarEventStatus.UPCOMING);

            LocalDate displayDeadline = weekEnd;
            if (displayDeadline.isBefore(startDate) || displayDeadline.isAfter(endDate)) {
                displayDeadline = weekStart;
            }

            out.add(new CalendarEventDto(
                    "LEARNING-" + item.getId(),
                    item.getId(),
                    CalendarSourceModule.LEARNING,
                    item.getTitle(),
                    item.getCompletedUnits() + "/" + item.getTargetUnits() + " " + item.getUnitLabel() + " (Week ending " + weekEnd + ")",
                    displayDeadline,
                    null,
                    displayDeadline,
                    null,
                    item.getItemType().name(),
                    status,
                    done,
                    null,
                    "/learning",
                    done ? CalendarActionType.NONE : CalendarActionType.COMPLETE_LEARNING,
                    String.valueOf(item.getTargetUnits())
            ));
        }
    }

    private void collectSavingsDeadlineEvents(
            Long userId, LocalDate startDate, LocalDate endDate, LocalDate todayIst, List<CalendarEventDto> out
    ) {
        List<SavingsGoal> goals = savingsGoalRepository.findByUserIdOrderByCreatedAtDescIdDesc(userId);
        if (goals.isEmpty()) return;

        Map<Long, BigDecimal> savedByGoal = new HashMap<>();
        for (SavingsTransaction tx : savingsTransactionRepository.findByUserIdOrderByTransactionDateDescIdDesc(userId)) {
            BigDecimal delta = tx.getType() == SavingsTransactionType.CONTRIBUTION
                    ? tx.getAmount()
                    : tx.getAmount().negate();
            savedByGoal.merge(tx.getGoalId(), delta, BigDecimal::add);
        }

        for (SavingsGoal goal : goals) {
            if (goal.getStatus() == SavingsGoalStatus.ARCHIVED || goal.getDeadline() == null) {
                continue;
            }
            LocalDate deadline = goal.getDeadline();
            if (deadline.isBefore(startDate) || deadline.isAfter(endDate)) {
                continue;
            }
            BigDecimal saved = savedByGoal.getOrDefault(goal.getId(), BigDecimal.ZERO).max(BigDecimal.ZERO);
            BigDecimal remaining = goal.getTargetAmount().subtract(saved).max(BigDecimal.ZERO);
            boolean done = goal.getStatus() == SavingsGoalStatus.COMPLETED || remaining.compareTo(BigDecimal.ZERO) <= 0;

            CalendarEventStatus status = done
                    ? CalendarEventStatus.COMPLETED
                    : (deadline.isBefore(todayIst) ? CalendarEventStatus.OVERDUE : CalendarEventStatus.UPCOMING);

            out.add(new CalendarEventDto(
                    "SAVINGS-" + goal.getId(),
                    goal.getId(),
                    CalendarSourceModule.SAVINGS,
                    "Goal: " + goal.getName(),
                    goal.getDescription() != null ? goal.getDescription() : "Savings goal target deadline",
                    deadline,
                    null,
                    deadline,
                    null,
                    goal.getCategory(),
                    status,
                    done,
                    done ? goal.getTargetAmount() : remaining,
                    "/savings",
                    CalendarActionType.NONE,
                    null
            ));
        }
    }

    private void collectDailyLogEvents(
            Long userId, LocalDate startDate, LocalDate endDate, List<CalendarEventDto> out
    ) {
        List<DailyLog> logs = dailyLogRepository.findByUserIdAndLogDateBetweenOrderByLogDateAscCreatedAtAsc(
                userId, startDate, endDate
        );
        for (DailyLog log : logs) {
            out.add(new CalendarEventDto(
                    "LOG-" + log.getId(),
                    log.getId(),
                    CalendarSourceModule.DAILY_LOG,
                    log.getSummary(),
                    "Activity logged under " + log.getTag().name(),
                    log.getLogDate(),
                    log.getTimeSlot() != null ? log.getTimeSlot().name() : null,
                    log.getLogDate(),
                    null,
                    log.getTag().name(),
                    CalendarEventStatus.COMPLETED,
                    true,
                    null,
                    "/",
                    CalendarActionType.NONE,
                    null
            ));
        }
    }

    private void collectPersonalEvents(
            Long userId, LocalDate startDate, LocalDate endDate, LocalDate todayIst, List<CalendarEventDto> out
    ) {
        List<CalendarEvent> personal = calendarEventRepository
                .findByUserIdAndStartDateLessThanEqualAndEndDateGreaterThanEqualOrderByStartDateAscStartTimeAscIdAsc(
                        userId, endDate, startDate
                );
        for (CalendarEvent ev : personal) {
            out.add(toPersonalDto(ev, todayIst));
        }
    }

    private CalendarEventDto toPersonalDto(CalendarEvent ev, LocalDate todayIst) {
        LocalDate end = ev.getEndDate() != null ? ev.getEndDate() : ev.getStartDate();
        CalendarEventStatus status = ev.isCompleted()
                ? CalendarEventStatus.COMPLETED
                : (end.isBefore(todayIst) ? CalendarEventStatus.OVERDUE : CalendarEventStatus.UPCOMING);

        return new CalendarEventDto(
                "PERSONAL-" + ev.getId(),
                ev.getId(),
                CalendarSourceModule.PERSONAL,
                ev.getTitle(),
                ev.getDescription(),
                ev.getStartDate(),
                ev.getStartTime(),
                end,
                ev.getEndTime(),
                ev.getCategory(),
                status,
                ev.isCompleted(),
                null,
                "/calendar",
                CalendarActionType.TOGGLE_PERSONAL,
                null
        );
    }

    private boolean isBillMatchedInMonthExpenses(RecurringBill bill, YearMonth ym, List<Expense> expenses) {
        if (bill.getTitle() == null) return false;
        String title = bill.getTitle().trim().toLowerCase(Locale.ROOT);
        for (Expense e : expenses) {
            if (e.getSpentDate() == null || !YearMonth.from(e.getSpentDate()).equals(ym) || e.getNote() == null) {
                continue;
            }
            String note = e.getNote().trim().toLowerCase(Locale.ROOT);
            if (note.equals(title + " (recurring)")) {
                return true;
            }
            if (note.equals(title) && e.getAmount() != null && bill.getAmount().compareTo(e.getAmount()) == 0) {
                return true;
            }
        }
        return false;
    }

    private String normalizeCategory(String category) {
        if (category == null || category.isBlank()) {
            return "PERSONAL";
        }
        return category.trim().toUpperCase(Locale.ROOT);
    }

    private String trimToNull(String val) {
        if (val == null) return null;
        String trimmed = val.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
