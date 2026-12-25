package com.dinfolio.sync;

import com.dinfolio.auth.AuthService;
import com.dinfolio.auth.User;
import com.dinfolio.auth.UserRepository;
import com.dinfolio.auth.dto.UpdateBudgetRequest;
import com.dinfolio.auth.dto.UpdateProfileRequest;
import com.dinfolio.calendar.CalendarEvent;
import com.dinfolio.calendar.CalendarEventRepository;
import com.dinfolio.calendar.UnifiedCalendarService;
import com.dinfolio.calendar.dto.CreateCalendarEventRequest;
import com.dinfolio.calendar.dto.UpdateCalendarEventRequest;
import com.dinfolio.common.DateUtil;
import com.dinfolio.dailylog.*;
import com.dinfolio.dailylog.dto.CreateDailyLogRequest;
import com.dinfolio.dailylog.dto.UpdateDailyLogRequest;
import com.dinfolio.dues.*;
import com.dinfolio.dues.dto.*;
import com.dinfolio.expense.*;
import com.dinfolio.expense.dto.*;
import com.dinfolio.learning.*;
import com.dinfolio.learning.dto.CreateLearningItemRequest;
import com.dinfolio.learning.dto.UpdateProgressRequest;
import com.dinfolio.savings.*;
import com.dinfolio.savings.dto.CreateSavingsGoalRequest;
import com.dinfolio.savings.dto.SavingsTransactionRequest;
import com.dinfolio.savings.dto.UpdateSavingsGoalRequest;
import com.dinfolio.sync.dto.*;
import com.dinfolio.target.*;
import com.dinfolio.target.dto.CreateTargetRequest;
import com.dinfolio.target.dto.UpdateTargetRequest;
import com.dinfolio.tiffin.TiffinEntry;
import com.dinfolio.tiffin.TiffinEntryRepository;
import com.dinfolio.tiffin.TiffinService;
import com.dinfolio.tiffin.dto.ToggleTiffinRequest;
import com.dinfolio.weeklyreview.WeeklyLifeReportService;
import com.dinfolio.weeklyreview.WeeklyReview;
import com.dinfolio.weeklyreview.WeeklyReviewRepository;
import com.dinfolio.weeklyreview.dto.SaveWeeklyReviewRequest;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;

@Service
public class SyncService {

    private static final int DEFAULT_BATCH_SIZE = 500;
    private static final int MAX_BATCH_SIZE = 1000;

    @PersistenceContext
    private EntityManager entityManager;

    private final UserSyncStateRepository stateRepository;
    private final SyncChangeLogRepository changeLogRepository;
    private final SyncIdempotencyRepository idempotencyRepository;
    private final SyncChangeRecorder changeRecorder;

    private final UserRepository userRepository;
    private final AuthService authService;
    private final ExpenseRepository expenseRepository;
    private final ExpenseService expenseService;
    private final ExpenseCategoryRepository expenseCategoryRepository;
    private final MonthlyBudgetRepository monthlyBudgetRepository;
    private final RecurringBillRepository recurringBillRepository;
    private final RecurringBillService recurringBillService;
    private final TiffinEntryRepository tiffinEntryRepository;
    private final TiffinService tiffinService;
    private final DailyLogRepository dailyLogRepository;
    private final DailyLogService dailyLogService;
    private final DailyTargetRepository dailyTargetRepository;
    private final TargetCompletionRepository targetCompletionRepository;
    private final TargetService targetService;
    private final WeeklyLearningItemRepository learningRepository;
    private final LearningService learningService;
    private final DueEntryRepository dueEntryRepository;
    private final DueRepaymentRepository dueRepaymentRepository;
    private final DueService dueService;
    private final EmiPlanRepository emiPlanRepository;
    private final EmiPaymentRepository emiPaymentRepository;
    private final EmiService emiService;
    private final SavingsGoalRepository savingsGoalRepository;
    private final SavingsTransactionRepository savingsTransactionRepository;
    private final SavingsGoalService savingsGoalService;
    private final WeeklyReviewRepository weeklyReviewRepository;
    private final WeeklyLifeReportService weeklyLifeReportService;
    private final CalendarEventRepository calendarEventRepository;
    private final UnifiedCalendarService unifiedCalendarService;

    public SyncService(
            UserSyncStateRepository stateRepository,
            SyncChangeLogRepository changeLogRepository,
            SyncIdempotencyRepository idempotencyRepository,
            SyncChangeRecorder changeRecorder,
            UserRepository userRepository,
            AuthService authService,
            ExpenseRepository expenseRepository,
            ExpenseService expenseService,
            ExpenseCategoryRepository expenseCategoryRepository,
            MonthlyBudgetRepository monthlyBudgetRepository,
            RecurringBillRepository recurringBillRepository,
            RecurringBillService recurringBillService,
            TiffinEntryRepository tiffinEntryRepository,
            TiffinService tiffinService,
            DailyLogRepository dailyLogRepository,
            DailyLogService dailyLogService,
            DailyTargetRepository dailyTargetRepository,
            TargetCompletionRepository targetCompletionRepository,
            TargetService targetService,
            WeeklyLearningItemRepository learningRepository,
            LearningService learningService,
            DueEntryRepository dueEntryRepository,
            DueRepaymentRepository dueRepaymentRepository,
            DueService dueService,
            EmiPlanRepository emiPlanRepository,
            EmiPaymentRepository emiPaymentRepository,
            EmiService emiService,
            SavingsGoalRepository savingsGoalRepository,
            SavingsTransactionRepository savingsTransactionRepository,
            SavingsGoalService savingsGoalService,
            WeeklyReviewRepository weeklyReviewRepository,
            WeeklyLifeReportService weeklyLifeReportService,
            CalendarEventRepository calendarEventRepository,
            UnifiedCalendarService unifiedCalendarService
    ) {
        this.stateRepository = stateRepository;
        this.changeLogRepository = changeLogRepository;
        this.idempotencyRepository = idempotencyRepository;
        this.changeRecorder = changeRecorder;
        this.userRepository = userRepository;
        this.authService = authService;
        this.expenseRepository = expenseRepository;
        this.expenseService = expenseService;
        this.expenseCategoryRepository = expenseCategoryRepository;
        this.monthlyBudgetRepository = monthlyBudgetRepository;
        this.recurringBillRepository = recurringBillRepository;
        this.recurringBillService = recurringBillService;
        this.tiffinEntryRepository = tiffinEntryRepository;
        this.tiffinService = tiffinService;
        this.dailyLogRepository = dailyLogRepository;
        this.dailyLogService = dailyLogService;
        this.dailyTargetRepository = dailyTargetRepository;
        this.targetCompletionRepository = targetCompletionRepository;
        this.targetService = targetService;
        this.learningRepository = learningRepository;
        this.learningService = learningService;
        this.dueEntryRepository = dueEntryRepository;
        this.dueRepaymentRepository = dueRepaymentRepository;
        this.dueService = dueService;
        this.emiPlanRepository = emiPlanRepository;
        this.emiPaymentRepository = emiPaymentRepository;
        this.emiService = emiService;
        this.savingsGoalRepository = savingsGoalRepository;
        this.savingsTransactionRepository = savingsTransactionRepository;
        this.savingsGoalService = savingsGoalService;
        this.weeklyReviewRepository = weeklyReviewRepository;
        this.weeklyLifeReportService = weeklyLifeReportService;
        this.calendarEventRepository = calendarEventRepository;
        this.unifiedCalendarService = unifiedCalendarService;
    }

    @Transactional(readOnly = true)
    public SyncStatusResponse getStatus(Long userId) {
        UserSyncState state = stateRepository.findById(userId).orElseGet(() -> new UserSyncState(userId));
        return new SyncStatusResponse(userId, state.getLatestSeq(), state.getMinValidSeq(), Instant.now());
    }

    @Transactional(readOnly = true)
    public SyncBootstrapResponse bootstrap(
            Long userId,
            String phaseInput,
            SyncModule module,
            Long afterIdInput,
            Integer limitInput
    ) {
        UserSyncState state = stateRepository.findById(userId).orElseGet(() -> new UserSyncState(userId));
        long serverSeq = state.getLatestSeq();
        String phase = (phaseInput != null && "HISTORICAL".equalsIgnoreCase(phaseInput.trim()))
                ? "HISTORICAL"
                : "PRIORITY";
        int pageSize = clampBatchSize(limitInput);

        if ("PRIORITY".equals(phase)) {
            LocalDate todayIst = DateUtil.todayIst();
            YearMonth currentYm = YearMonth.from(todayIst);
            LocalDate prevMonthStart = currentYm.minusMonths(1).atDay(1);
            LocalDate monthEnd = currentYm.atEndOfMonth();

            Map<SyncModule, List<Map<String, Object>>> priority = new EnumMap<>(SyncModule.class);
            userRepository.findById(userId).ifPresent(u ->
                    priority.put(SyncModule.USER_PREFERENCE, List.of(serializeUserPreference(u)))
            );
            priority.put(SyncModule.EXPENSE_CATEGORY, expenseCategoryRepository.findByUserIdOrderByNameAsc(userId)
                    .stream().map(this::serializeCategory).toList());
            priority.put(SyncModule.MONTHLY_BUDGET, monthlyBudgetRepository.findAll().stream()
                    .filter(b -> userId.equals(b.getUserId()))
                    .map(this::serializeBudget).toList());
            priority.put(SyncModule.EXPENSE, expenseRepository
                    .findByUserIdAndSpentDateBetweenOrderBySpentDateDescIdDesc(userId, prevMonthStart, monthEnd)
                    .stream().map(this::serializeExpense).toList());
            priority.put(SyncModule.RECURRING_BILL, recurringBillRepository.findByUserIdOrderByDueDayAscIdAsc(userId)
                    .stream().map(this::serializeBill).toList());
            priority.put(SyncModule.DAILY_TARGET, dailyTargetRepository.findByUserIdOrderByIsActiveDescSortOrderAscIdAsc(userId)
                    .stream().map(this::serializeTarget).toList());
            priority.put(SyncModule.TARGET_COMPLETION, targetCompletionRepository
                    .findByUserIdAndIsCompletedTrueAndCompletedDateBetween(userId, todayIst.minusDays(60), todayIst)
                    .stream().map(this::serializeTargetCompletion).toList());
            priority.put(SyncModule.WEEKLY_LEARNING, learningRepository
                    .findItemsSince(userId, DateUtil.toWeekMonday(todayIst.minusWeeks(5)))
                    .stream().map(this::serializeLearning).toList());
            priority.put(SyncModule.TIFFIN_ENTRY, tiffinEntryRepository
                    .findByUserIdAndEntryDateBetweenOrderByEntryDateAsc(userId, currentYm.atDay(1), monthEnd)
                    .stream().map(this::serializeTiffin).toList());
            priority.put(SyncModule.DUE_ENTRY, dueEntryRepository.findByUserIdOrderByTransactionDateDescIdDesc(userId)
                    .stream().map(this::serializeDue).toList());
            priority.put(SyncModule.EMI_PLAN, emiPlanRepository.findByUserIdOrderByStartMonthDescIdDesc(userId)
                    .stream().map(this::serializeEmiPlan).toList());
            priority.put(SyncModule.SAVINGS_GOAL, savingsGoalRepository.findByUserIdOrderByCreatedAtDescIdDesc(userId)
                    .stream().map(this::serializeSavingsGoal).toList());

            return new SyncBootstrapResponse("PRIORITY", null, serverSeq, 0L, true, priority, List.of());
        }

        if (module == null) {
            throw new IllegalArgumentException("module parameter is required for HISTORICAL bootstrap phase");
        }
        long afterId = afterIdInput != null ? afterIdInput : 0L;
        BatchResult batch = fetchModuleBatch(module, userId, afterId, pageSize);
        return new SyncBootstrapResponse("HISTORICAL", module, serverSeq, batch.nextAfterId(), batch.hasMore(), Map.of(), batch.records());
    }

    @Transactional(readOnly = true)
    public SyncPullResponse pull(Long userId, Long sinceInput, Integer limitInput) {
        UserSyncState state = stateRepository.findById(userId).orElseGet(() -> new UserSyncState(userId));
        long since = sinceInput != null ? sinceInput : 0L;
        long minValid = state.getMinValidSeq();
        long latest = state.getLatestSeq();

        if (since < minValid) {
            return new SyncPullResponse(latest, minValid, true, false, List.of());
        }

        int pageSize = clampBatchSize(limitInput);
        List<SyncChangeLog> rawLogs = changeLogRepository.findByUserIdAndSyncSeqGreaterThanOrderBySyncSeqAsc(
                userId, since, PageRequest.of(0, pageSize + 1)
        );
        boolean hasMore = rawLogs.size() > pageSize;
        List<SyncChangeLog> slice = hasMore ? rawLogs.subList(0, pageSize) : rawLogs;

        // Collapse multiple updates to the same entity within one batch while preserving order of latest seq
        Map<String, SyncChangeLog> latestPerRecord = new LinkedHashMap<>();
        for (SyncChangeLog log : slice) {
            String key = log.getModuleName().name() + ":" + log.getRecordId();
            latestPerRecord.remove(key);
            latestPerRecord.put(key, log);
        }

        List<SyncRecordEnvelopeDto> changes = new ArrayList<>();
        for (SyncChangeLog log : latestPerRecord.values()) {
            Map<String, Object> data = null;
            SyncOperationType op = log.getOperationType();
            if (op != SyncOperationType.DELETE) {
                data = loadSerializedRecord(log.getModuleName(), userId, log.getRecordId());
                if (data == null) {
                    op = SyncOperationType.DELETE;
                }
            }
            changes.add(new SyncRecordEnvelopeDto(
                    log.getModuleName(),
                    log.getRecordId(),
                    op,
                    log.getRecordVersion(),
                    log.getSyncSeq(),
                    log.getModifiedAt(),
                    data
            ));
        }

        return new SyncPullResponse(latest, minValid, false, hasMore, changes);
    }

    @Transactional
    public SyncPushResponse push(Long userId, SyncPushRequest request) {
        Map<String, Long> sessionTempIdMap = new HashMap<>();
        List<SyncPushResponse.SyncPushAckDto> acks = new ArrayList<>();

        for (SyncPushRequest.SyncPushOperationDto op : request.operations()) {
            Optional<SyncIdempotency> existingAck = idempotencyRepository.findByUserIdAndOperationId(userId, op.operationId());
            if (existingAck.isPresent()) {
                SyncIdempotency prev = existingAck.get();
                if (op.recordId() != null && op.recordId() < 0 && prev.getServerRecordId() != null) {
                    sessionTempIdMap.put(op.module().name() + ":" + op.recordId(), prev.getServerRecordId());
                }
                Map<String, Object> current = prev.getServerRecordId() != null
                        ? loadSerializedRecord(op.module(), userId, prev.getServerRecordId())
                        : null;
                acks.add(new SyncPushResponse.SyncPushAckDto(
                        op.operationId(),
                        op.module(),
                        op.recordId(),
                        prev.getServerRecordId(),
                        prev.getResultingVersion(),
                        "DUPLICATE",
                        null,
                        current
                ));
                continue;
            }

            try {
                SyncPushResponse.SyncPushAckDto ack = processSingleOperation(userId, op, sessionTempIdMap);
                if (!"CONFLICT".equals(ack.status()) && !"PERMANENT_ERROR".equals(ack.status())) {
                    idempotencyRepository.save(new SyncIdempotency(
                            userId,
                            request.clientId(),
                            op.operationId(),
                            op.module(),
                            ack.serverRecordId(),
                            ack.resultingVersion(),
                            ack.status()
                    ));
                }
                acks.add(ack);
            } catch (IllegalArgumentException | org.springframework.security.access.AccessDeniedException ex) {
                acks.add(new SyncPushResponse.SyncPushAckDto(
                        op.operationId(),
                        op.module(),
                        op.recordId(),
                        resolveId(op.module(), op.recordId(), sessionTempIdMap),
                        null,
                        "PERMANENT_ERROR",
                        ex.getMessage(),
                        null
                ));
            }
        }

        UserSyncState state = stateRepository.findById(userId).orElseGet(() -> new UserSyncState(userId));
        return new SyncPushResponse(state.getLatestSeq(), acks);
    }

    private SyncPushResponse.SyncPushAckDto processSingleOperation(
            Long userId,
            SyncPushRequest.SyncPushOperationDto op,
            Map<String, Long> tempMap
    ) {
        Map<String, Object> p = op.payload() != null ? op.payload() : Map.of();
        Long resolvedId = resolveId(op.module(), op.recordId(), tempMap);

        return switch (op.module()) {
            case EXPENSE -> handleExpenseOp(userId, op, resolvedId, p, tempMap);
            case EXPENSE_CATEGORY -> handleCategoryOp(userId, op, resolvedId, p, tempMap);
            case MONTHLY_BUDGET -> handleBudgetOp(userId, op, p);
            case RECURRING_BILL -> handleBillOp(userId, op, resolvedId, p, tempMap);
            case TIFFIN_ENTRY -> handleTiffinOp(userId, op, p);
            case DAILY_LOG -> handleDailyLogOp(userId, op, resolvedId, p, tempMap);
            case DAILY_TARGET -> handleTargetOp(userId, op, resolvedId, p, tempMap);
            case TARGET_COMPLETION -> handleTargetCompletionOp(userId, op, p, tempMap);
            case WEEKLY_LEARNING -> handleLearningOp(userId, op, resolvedId, p, tempMap);
            case DUE_ENTRY -> handleDueOp(userId, op, resolvedId, p, tempMap);
            case DUE_REPAYMENT -> handleDueRepaymentOp(userId, op, resolvedId, p, tempMap);
            case EMI_PLAN -> handleEmiPlanOp(userId, op, resolvedId, p, tempMap);
            case EMI_PAYMENT -> handleEmiPaymentOp(userId, op, p, tempMap);
            case SAVINGS_GOAL -> handleSavingsGoalOp(userId, op, resolvedId, p, tempMap);
            case SAVINGS_TRANSACTION -> handleSavingsTxOp(userId, op, resolvedId, p, tempMap);
            case WEEKLY_REVIEW -> handleWeeklyReviewOp(userId, op, p);
            case CALENDAR_EVENT -> handleCalendarEventOp(userId, op, resolvedId, p, tempMap);
            case USER_PREFERENCE -> handleUserPreferenceOp(userId, op, p);
        };
    }

    private SyncPushResponse.SyncPushAckDto handleExpenseOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Long id, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        if (op.operationType() == SyncOperationType.CREATE) {
            ExpenseDto created = expenseService.createExpense(userId, new CreateExpenseRequest(
                    decimal(p.get("amount")),
                    str(p.get("category")),
                    PaymentMode.valueOf(str(p.get("paymentMode"))),
                    optStr(p.get("note")),
                    date(p.get("spentDate"))
            ));
            registerTempId(op.module(), op.recordId(), created.id(), tempMap);
            Expense saved = expenseRepository.findByIdAndUserId(created.id(), userId).orElseThrow();
            return appliedAck(op, saved.getId(), saved.getVersion(), serializeExpense(saved));
        }
        Optional<Expense> existingOpt = id != null ? expenseRepository.findByIdAndUserId(id, userId) : Optional.empty();
        if (existingOpt.isEmpty()) {
            return conflictAck(op, id, "Expense no longer exists on server", null);
        }
        Expense existing = existingOpt.get();
        if (hasVersionConflict(op.expectedVersion(), existing.getVersion())) {
            return conflictAck(op, id, "Expense modified on another device", serializeExpense(existing));
        }
        if (op.operationType() == SyncOperationType.DELETE) {
            expenseService.deleteExpense(userId, id);
            return appliedAck(op, id, existing.getVersion(), null);
        }
        expenseService.updateExpense(userId, id, new UpdateExpenseRequest(
                decimal(p.get("amount")),
                str(p.get("category")),
                PaymentMode.valueOf(str(p.get("paymentMode"))),
                optStr(p.get("note")),
                date(p.get("spentDate"))
        ));
        Expense updated = expenseRepository.findByIdAndUserId(id, userId).orElseThrow();
        return appliedAck(op, id, updated.getVersion(), serializeExpense(updated));
    }

    private SyncPushResponse.SyncPushAckDto handleCategoryOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Long id, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        if (op.operationType() == SyncOperationType.CREATE) {
            String normalized = str(p.get("name")).trim().toUpperCase();
            Optional<ExpenseCategory> dup = expenseCategoryRepository.findByUserIdOrderByNameAsc(userId).stream()
                    .filter(c -> c.getName().equalsIgnoreCase(normalized)).findFirst();
            ExpenseCategory saved = dup.orElseGet(() -> {
                ExpenseCategory c = expenseCategoryRepository.save(new ExpenseCategory(userId, normalized));
                changeRecorder.recordUpsert(userId, SyncModule.EXPENSE_CATEGORY, c.getId(), c.getVersion());
                return c;
            });
            registerTempId(op.module(), op.recordId(), saved.getId(), tempMap);
            return appliedAck(op, saved.getId(), saved.getVersion(), serializeCategory(saved));
        }
        Optional<ExpenseCategory> existingOpt = id != null ? expenseCategoryRepository.findByIdAndUserId(id, userId) : Optional.empty();
        if (existingOpt.isEmpty()) {
            return appliedAck(op, id, 1L, null);
        }
        ExpenseCategory cat = existingOpt.get();
        Long ver = cat.getVersion();
        expenseCategoryRepository.delete(cat);
        changeRecorder.recordDelete(userId, SyncModule.EXPENSE_CATEGORY, id, ver);
        return appliedAck(op, id, ver, null);
    }

    private SyncPushResponse.SyncPushAckDto handleBudgetOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Map<String, Object> p
    ) {
        String month = str(p.get("budgetMonth") != null ? p.get("budgetMonth") : p.get("month"));
        BigDecimal amt = decimal(p.get("amount") != null ? p.get("amount") : p.get("monthlyBudget"));
        Optional<MonthlyBudget> existing = monthlyBudgetRepository.findByUserIdAndBudgetMonth(userId, month);
        if (existing.isPresent() && hasVersionConflict(op.expectedVersion(), existing.get().getVersion())) {
            return conflictAck(op, existing.get().getId(), "Budget updated on another device", serializeBudget(existing.get()));
        }
        authService.updateBudget(userId, new UpdateBudgetRequest(amt, month));
        MonthlyBudget updated = monthlyBudgetRepository.findByUserIdAndBudgetMonth(userId, month).orElseThrow();
        return appliedAck(op, updated.getId(), updated.getVersion(), serializeBudget(updated));
    }

    private SyncPushResponse.SyncPushAckDto handleBillOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Long id, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        if (op.operationType() == SyncOperationType.CREATE) {
            RecurringBillDto dto = recurringBillService.createBill(userId, new CreateRecurringBillRequest(
                    str(p.get("title")),
                    decimal(p.get("amount")),
                    str(p.get("category")),
                    PaymentMode.valueOf(str(p.get("paymentMode"))),
                    intVal(p.get("dueDay"), 1)
            ));
            registerTempId(op.module(), op.recordId(), dto.id(), tempMap);
            RecurringBill saved = recurringBillRepository.findByIdAndUserId(dto.id(), userId).orElseThrow();
            return appliedAck(op, saved.getId(), saved.getVersion(), serializeBill(saved));
        }
        Optional<RecurringBill> existingOpt = id != null ? recurringBillRepository.findByIdAndUserId(id, userId) : Optional.empty();
        if (existingOpt.isEmpty()) {
            return conflictAck(op, id, "Recurring bill not found on server", null);
        }
        RecurringBill existing = existingOpt.get();
        if (hasVersionConflict(op.expectedVersion(), existing.getVersion())) {
            return conflictAck(op, id, "Recurring bill modified on another device", serializeBill(existing));
        }
        if (op.operationType() == SyncOperationType.DELETE) {
            recurringBillService.deleteBill(userId, id);
            return appliedAck(op, id, existing.getVersion(), null);
        }
        if ("LOG_BILL".equals(optStr(p.get("action")))) {
            recurringBillService.logBillForMonth(userId, id, optStr(p.get("month")));
        }
        RecurringBill updated = recurringBillRepository.findByIdAndUserId(id, userId).orElseThrow();
        return appliedAck(op, id, updated.getVersion(), serializeBill(updated));
    }

    private SyncPushResponse.SyncPushAckDto handleTiffinOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Map<String, Object> p
    ) {
        LocalDate entryDate = date(p.get("entryDate") != null ? p.get("entryDate") : p.get("date"));
        Optional<TiffinEntry> existing = tiffinEntryRepository.findByUserIdAndEntryDate(userId, entryDate);
        if (existing.isPresent() && hasVersionConflict(op.expectedVersion(), existing.get().getVersion())) {
            return conflictAck(op, existing.get().getId(), "Tiffin entry modified on another device", serializeTiffin(existing.get()));
        }
        if (p.containsKey("mealType")) {
            tiffinService.toggleMeal(userId, new ToggleTiffinRequest(
                    entryDate,
                    str(p.get("mealType")),
                    boolObj(p.get("received")),
                    optStr(p.get("time")),
                    optStr(p.get("note")),
                    p.get("price") != null ? decimal(p.get("price")) : null
            ));
        } else {
            TiffinEntry entry = existing.orElseGet(() -> new TiffinEntry(userId, entryDate));
            entry.setLunchReceived(boolVal(p.get("lunchReceived")));
            entry.setLunchTime(optStr(p.get("lunchTime")));
            entry.setLunchNote(optStr(p.get("lunchNote")));
            entry.setLunchPrice(p.get("lunchPrice") != null ? decimal(p.get("lunchPrice")) : null);
            entry.setDinnerReceived(boolVal(p.get("dinnerReceived")));
            entry.setDinnerTime(optStr(p.get("dinnerTime")));
            entry.setDinnerNote(optStr(p.get("dinnerNote")));
            entry.setDinnerPrice(p.get("dinnerPrice") != null ? decimal(p.get("dinnerPrice")) : null);
            if (entry.getId() != null) entry.bumpVersion();
            entry = tiffinEntryRepository.save(entry);
            changeRecorder.recordUpsert(userId, SyncModule.TIFFIN_ENTRY, entry.getId(), entry.getVersion());
        }
        TiffinEntry saved = tiffinEntryRepository.findByUserIdAndEntryDate(userId, entryDate).orElseThrow();
        return appliedAck(op, saved.getId(), saved.getVersion(), serializeTiffin(saved));
    }

    private SyncPushResponse.SyncPushAckDto handleDailyLogOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Long id, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        if (op.operationType() == SyncOperationType.CREATE) {
            var dto = dailyLogService.createLog(userId, new CreateDailyLogRequest(
                    date(p.get("logDate")),
                    LogTag.valueOf(str(p.get("tag"))),
                    str(p.get("summary")),
                    p.get("timeSlot") != null ? TimeSlot.valueOf(str(p.get("timeSlot"))) : null
            ));
            registerTempId(op.module(), op.recordId(), dto.id(), tempMap);
            DailyLog saved = dailyLogRepository.findByIdAndUserId(dto.id(), userId).orElseThrow();
            return appliedAck(op, saved.getId(), saved.getVersion(), serializeDailyLog(saved));
        }
        Optional<DailyLog> existingOpt = id != null ? dailyLogRepository.findByIdAndUserId(id, userId) : Optional.empty();
        if (existingOpt.isEmpty()) {
            return conflictAck(op, id, "Daily log not found on server", null);
        }
        DailyLog existing = existingOpt.get();
        if (hasVersionConflict(op.expectedVersion(), existing.getVersion())) {
            return conflictAck(op, id, "Daily log modified on another device", serializeDailyLog(existing));
        }
        if (op.operationType() == SyncOperationType.DELETE) {
            dailyLogService.deleteLog(userId, id);
            return appliedAck(op, id, existing.getVersion(), null);
        }
        dailyLogService.updateLog(userId, id, new UpdateDailyLogRequest(
                date(p.get("logDate")),
                LogTag.valueOf(str(p.get("tag"))),
                str(p.get("summary")),
                p.get("timeSlot") != null ? TimeSlot.valueOf(str(p.get("timeSlot"))) : null
        ));
        DailyLog updated = dailyLogRepository.findByIdAndUserId(id, userId).orElseThrow();
        return appliedAck(op, id, updated.getVersion(), serializeDailyLog(updated));
    }

    private SyncPushResponse.SyncPushAckDto handleTargetOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Long id, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        if (op.operationType() == SyncOperationType.CREATE) {
            var dto = targetService.createTarget(userId, new CreateTargetRequest(
                    str(p.get("title")),
                    optStr(p.get("category")),
                    p.get("frequency") != null ? TargetFrequency.valueOf(str(p.get("frequency"))) : TargetFrequency.DAILY,
                    optStr(p.get("daysOfWeek")),
                    p.get("targetDate") != null ? date(p.get("targetDate")) : null,
                    p.get("sortOrder") != null ? intVal(p.get("sortOrder"), 0) : 0
            ));
            registerTempId(op.module(), op.recordId(), dto.id(), tempMap);
            DailyTarget saved = dailyTargetRepository.findByIdAndUserId(dto.id(), userId).orElseThrow();
            return appliedAck(op, saved.getId(), saved.getVersion(), serializeTarget(saved));
        }
        Optional<DailyTarget> existingOpt = id != null ? dailyTargetRepository.findByIdAndUserId(id, userId) : Optional.empty();
        if (existingOpt.isEmpty()) {
            return conflictAck(op, id, "Habit target not found on server", null);
        }
        DailyTarget existing = existingOpt.get();
        if (hasVersionConflict(op.expectedVersion(), existing.getVersion())) {
            return conflictAck(op, id, "Habit target modified on another device", serializeTarget(existing));
        }
        if (op.operationType() == SyncOperationType.DELETE) {
            targetService.deleteTarget(userId, id);
            return appliedAck(op, id, existing.getVersion(), null);
        }
        if ("ARCHIVE".equals(optStr(p.get("action")))) {
            targetService.toggleArchiveTarget(userId, id);
        } else {
            targetService.updateTarget(userId, id, new UpdateTargetRequest(
                    str(p.get("title")),
                    optStr(p.get("category")),
                    p.get("frequency") != null ? TargetFrequency.valueOf(str(p.get("frequency"))) : null,
                    optStr(p.get("daysOfWeek")),
                    p.get("targetDate") != null ? date(p.get("targetDate")) : null,
                    p.get("sortOrder") != null ? intVal(p.get("sortOrder"), 0) : null,
                    boolObj(p.get("isActive"))
            ));
        }
        DailyTarget updated = dailyTargetRepository.findByIdAndUserId(id, userId).orElseThrow();
        return appliedAck(op, id, updated.getVersion(), serializeTarget(updated));
    }

    private SyncPushResponse.SyncPushAckDto handleTargetCompletionOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        Long targetId = resolveId(SyncModule.DAILY_TARGET, longObj(p.get("targetId")), tempMap);
        LocalDate completedDate = date(p.get("completedDate"));
        boolean desired = p.get("isCompleted") != null ? boolVal(p.get("isCompleted")) : true;

        Optional<TargetCompletion> existing = targetCompletionRepository.findByTargetIdAndCompletedDate(targetId, completedDate);
        if (existing.isEmpty() || existing.get().isCompleted() != desired) {
            targetService.toggleCompletion(userId, targetId, completedDate);
        }
        TargetCompletion saved = targetCompletionRepository.findByTargetIdAndCompletedDate(targetId, completedDate).orElseThrow();
        return appliedAck(op, saved.getId(), saved.getVersion(), serializeTargetCompletion(saved));
    }

    private SyncPushResponse.SyncPushAckDto handleLearningOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Long id, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        if (op.operationType() == SyncOperationType.CREATE) {
            var dto = learningService.createItem(userId, new CreateLearningItemRequest(
                    p.get("weekStartDate") != null ? date(p.get("weekStartDate")) : null,
                    str(p.get("title")),
                    ItemType.valueOf(str(p.get("itemType"))),
                    str(p.get("unitLabel")),
                    intVal(p.get("targetUnits"), 1),
                    optStr(p.get("notes"))
            ));
            registerTempId(op.module(), op.recordId(), dto.id(), tempMap);
            WeeklyLearningItem saved = learningRepository.findByIdAndUserId(dto.id(), userId).orElseThrow();
            return appliedAck(op, saved.getId(), saved.getVersion(), serializeLearning(saved));
        }
        Optional<WeeklyLearningItem> existingOpt = id != null ? learningRepository.findByIdAndUserId(id, userId) : Optional.empty();
        if (existingOpt.isEmpty()) {
            return conflictAck(op, id, "Learning item not found on server", null);
        }
        WeeklyLearningItem existing = existingOpt.get();
        if (hasVersionConflict(op.expectedVersion(), existing.getVersion())) {
            return conflictAck(op, id, "Learning item modified on another device", serializeLearning(existing));
        }
        if (op.operationType() == SyncOperationType.DELETE) {
            learningService.deleteItem(userId, id);
            return appliedAck(op, id, existing.getVersion(), null);
        }
        learningService.updateProgress(userId, id, new UpdateProgressRequest(
                p.get("delta") != null ? intVal(p.get("delta"), 0) : null,
                p.get("completedUnits") != null ? intVal(p.get("completedUnits"), 0) : null,
                p.get("status") != null ? LearningStatus.valueOf(str(p.get("status"))) : null,
                optStr(p.get("notes"))
        ));
        WeeklyLearningItem updated = learningRepository.findByIdAndUserId(id, userId).orElseThrow();
        return appliedAck(op, id, updated.getVersion(), serializeLearning(updated));
    }

    private SyncPushResponse.SyncPushAckDto handleDueOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Long id, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        if (op.operationType() == SyncOperationType.CREATE) {
            DueEntryDto dto = dueService.createDue(userId, new CreateDueRequest(
                    DueType.valueOf(str(p.get("type"))),
                    str(p.get("personName")),
                    decimal(p.get("amount")),
                    date(p.get("transactionDate")),
                    p.get("dueDate") != null ? date(p.get("dueDate")) : null,
                    PaymentMode.valueOf(str(p.get("paymentMode"))),
                    optStr(p.get("description"))
            ));
            registerTempId(op.module(), op.recordId(), dto.id(), tempMap);
            DueEntry saved = dueEntryRepository.findByIdAndUserId(dto.id(), userId).orElseThrow();
            return appliedAck(op, saved.getId(), saved.getVersion(), serializeDue(saved));
        }
        Optional<DueEntry> existingOpt = id != null ? dueEntryRepository.findByIdAndUserId(id, userId) : Optional.empty();
        if (existingOpt.isEmpty()) {
            return conflictAck(op, id, "Due entry not found on server", null);
        }
        DueEntry existing = existingOpt.get();
        if (hasVersionConflict(op.expectedVersion(), existing.getVersion())) {
            return conflictAck(op, id, "Due entry modified on another device", serializeDue(existing));
        }
        if (op.operationType() == SyncOperationType.DELETE) {
            dueService.deleteDue(userId, id);
            return appliedAck(op, id, existing.getVersion(), null);
        }
        dueService.updateDue(userId, id, new UpdateDueRequest(
                DueType.valueOf(str(p.get("type"))),
                str(p.get("personName")),
                decimal(p.get("amount")),
                date(p.get("transactionDate")),
                p.get("dueDate") != null ? date(p.get("dueDate")) : null,
                PaymentMode.valueOf(str(p.get("paymentMode"))),
                optStr(p.get("description"))
        ));
        DueEntry updated = dueEntryRepository.findByIdAndUserId(id, userId).orElseThrow();
        return appliedAck(op, id, updated.getVersion(), serializeDue(updated));
    }

    private SyncPushResponse.SyncPushAckDto handleDueRepaymentOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Long id, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        Long dueId = resolveId(SyncModule.DUE_ENTRY, longObj(p.get("dueId")), tempMap);
        if (op.operationType() == SyncOperationType.CREATE) {
            RepaymentRequest req = new RepaymentRequest(
                    decimal(p.get("amount")),
                    p.get("repaymentDate") != null ? date(p.get("repaymentDate")) : null,
                    PaymentMode.valueOf(str(p.get("paymentMode"))),
                    optStr(p.get("note"))
            );
            if ("ADDITION".equals(optStr(p.get("recordType")))) {
                dueService.addAmount(userId, dueId, req);
            } else if ("SETTLE_FULL".equals(optStr(p.get("action")))) {
                dueService.settleFull(userId, dueId, req.paymentMode());
            } else {
                dueService.addRepayment(userId, dueId, req);
            }
            DueRepayment latest = dueRepaymentRepository.findByDueIdAndUserIdOrderByRepaymentDateDescIdDesc(dueId, userId)
                    .stream().findFirst().orElseThrow();
            registerTempId(op.module(), op.recordId(), latest.getId(), tempMap);
            return appliedAck(op, latest.getId(), latest.getVersion(), serializeDueRepayment(latest));
        }
        Optional<DueRepayment> existingOpt = id != null ? dueRepaymentRepository.findByIdAndUserId(id, userId) : Optional.empty();
        if (existingOpt.isEmpty()) {
            return conflictAck(op, id, "Repayment record not found on server", null);
        }
        DueRepayment existing = existingOpt.get();
        if (hasVersionConflict(op.expectedVersion(), existing.getVersion())) {
            return conflictAck(op, id, "Repayment modified on another device", serializeDueRepayment(existing));
        }
        if (op.operationType() == SyncOperationType.DELETE) {
            dueService.deleteRepayment(userId, id);
            return appliedAck(op, id, existing.getVersion(), null);
        }
        dueService.updateRepayment(userId, id, new RepaymentRequest(
                decimal(p.get("amount")),
                p.get("repaymentDate") != null ? date(p.get("repaymentDate")) : null,
                PaymentMode.valueOf(str(p.get("paymentMode"))),
                optStr(p.get("note"))
        ));
        DueRepayment updated = dueRepaymentRepository.findByIdAndUserId(id, userId).orElseThrow();
        return appliedAck(op, id, updated.getVersion(), serializeDueRepayment(updated));
    }

    private SyncPushResponse.SyncPushAckDto handleEmiPlanOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Long id, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        if (op.operationType() == SyncOperationType.CREATE) {
            EmiPlanDto dto = emiService.createEmi(userId, new CreateEmiRequest(
                    str(p.get("title")),
                    decimal(p.get("monthlyAmount")),
                    str(p.get("startMonth")),
                    intVal(p.get("totalMonths"), 12),
                    intVal(p.get("dueDay"), 5),
                    PaymentMode.valueOf(str(p.get("paymentMode"))),
                    optStr(p.get("description"))
            ));
            registerTempId(op.module(), op.recordId(), dto.id(), tempMap);
            EmiPlan saved = emiPlanRepository.findByIdAndUserId(dto.id(), userId).orElseThrow();
            return appliedAck(op, saved.getId(), saved.getVersion(), serializeEmiPlan(saved));
        }
        Optional<EmiPlan> existingOpt = id != null ? emiPlanRepository.findByIdAndUserId(id, userId) : Optional.empty();
        if (existingOpt.isEmpty()) {
            return conflictAck(op, id, "EMI plan not found on server", null);
        }
        EmiPlan existing = existingOpt.get();
        if (hasVersionConflict(op.expectedVersion(), existing.getVersion())) {
            return conflictAck(op, id, "EMI plan modified on another device", serializeEmiPlan(existing));
        }
        if (op.operationType() == SyncOperationType.DELETE) {
            emiService.deleteEmi(userId, id);
            return appliedAck(op, id, existing.getVersion(), null);
        }
        emiService.updateEmi(userId, id, new CreateEmiRequest(
                str(p.get("title")),
                decimal(p.get("monthlyAmount")),
                str(p.get("startMonth")),
                intVal(p.get("totalMonths"), 12),
                intVal(p.get("dueDay"), 5),
                PaymentMode.valueOf(str(p.get("paymentMode"))),
                optStr(p.get("description"))
        ));
        EmiPlan updated = emiPlanRepository.findByIdAndUserId(id, userId).orElseThrow();
        return appliedAck(op, id, updated.getVersion(), serializeEmiPlan(updated));
    }

    private SyncPushResponse.SyncPushAckDto handleEmiPaymentOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        Long emiId = resolveId(SyncModule.EMI_PLAN, longObj(p.get("emiId")), tempMap);
        String paidMonth = str(p.get("paidMonth"));
        if (op.operationType() == SyncOperationType.DELETE) {
            Optional<EmiPayment> existing = emiPaymentRepository.findByEmiIdAndUserIdAndPaidMonth(emiId, userId, paidMonth);
            Long payId = existing.map(EmiPayment::getId).orElse(null);
            Long ver = existing.map(EmiPayment::getVersion).orElse(1L);
            emiService.unmarkMonthPaid(userId, emiId, paidMonth);
            return appliedAck(op, payId, ver, null);
        }
        emiService.markMonthPaid(userId, emiId, paidMonth);
        EmiPayment saved = emiPaymentRepository.findByEmiIdAndUserIdAndPaidMonth(emiId, userId, paidMonth).orElseThrow();
        return appliedAck(op, saved.getId(), saved.getVersion(), serializeEmiPayment(saved));
    }

    private SyncPushResponse.SyncPushAckDto handleSavingsGoalOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Long id, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        if (op.operationType() == SyncOperationType.CREATE) {
            var dto = savingsGoalService.createGoal(userId, new CreateSavingsGoalRequest(
                    str(p.get("name")),
                    decimal(p.get("targetAmount")),
                    p.get("deadline") != null ? date(p.get("deadline")) : null,
                    str(p.get("category")),
                    optStr(p.get("description"))
            ));
            registerTempId(op.module(), op.recordId(), dto.id(), tempMap);
            SavingsGoal saved = savingsGoalRepository.findByIdAndUserId(dto.id(), userId).orElseThrow();
            return appliedAck(op, saved.getId(), saved.getVersion(), serializeSavingsGoal(saved));
        }
        Optional<SavingsGoal> existingOpt = id != null ? savingsGoalRepository.findByIdAndUserId(id, userId) : Optional.empty();
        if (existingOpt.isEmpty()) {
            return conflictAck(op, id, "Savings goal not found on server", null);
        }
        SavingsGoal existing = existingOpt.get();
        if (hasVersionConflict(op.expectedVersion(), existing.getVersion())) {
            return conflictAck(op, id, "Savings goal modified on another device", serializeSavingsGoal(existing));
        }
        if (op.operationType() == SyncOperationType.DELETE) {
            savingsGoalService.deleteGoal(userId, id);
            return appliedAck(op, id, existing.getVersion(), null);
        }
        if ("ARCHIVE".equals(optStr(p.get("action")))) {
            savingsGoalService.toggleArchive(userId, id);
        } else {
            savingsGoalService.updateGoal(userId, id, new UpdateSavingsGoalRequest(
                    str(p.get("name")),
                    decimal(p.get("targetAmount")),
                    p.get("deadline") != null ? date(p.get("deadline")) : null,
                    str(p.get("category")),
                    optStr(p.get("description"))
            ));
        }
        SavingsGoal updated = savingsGoalRepository.findByIdAndUserId(id, userId).orElseThrow();
        return appliedAck(op, id, updated.getVersion(), serializeSavingsGoal(updated));
    }

    private SyncPushResponse.SyncPushAckDto handleSavingsTxOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Long id, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        Long goalId = resolveId(SyncModule.SAVINGS_GOAL, longObj(p.get("goalId")), tempMap);
        if (op.operationType() == SyncOperationType.CREATE) {
            SavingsTransactionRequest req = new SavingsTransactionRequest(
                    decimal(p.get("amount")),
                    p.get("transactionDate") != null ? date(p.get("transactionDate")) : null,
                    PaymentMode.valueOf(str(p.get("paymentMode"))),
                    optStr(p.get("note"))
            );
            SavingsTransactionType type = SavingsTransactionType.valueOf(str(p.get("type")));
            if (type == SavingsTransactionType.WITHDRAWAL) {
                savingsGoalService.withdraw(userId, goalId, req);
            } else {
                savingsGoalService.addContribution(userId, goalId, req);
            }
            SavingsTransaction latest = savingsTransactionRepository
                    .findByGoalIdAndUserIdOrderByTransactionDateDescIdDesc(goalId, userId)
                    .stream().findFirst().orElseThrow();
            registerTempId(op.module(), op.recordId(), latest.getId(), tempMap);
            return appliedAck(op, latest.getId(), latest.getVersion(), serializeSavingsTransaction(latest));
        }
        Optional<SavingsTransaction> existingOpt = id != null ? savingsTransactionRepository.findByIdAndUserId(id, userId) : Optional.empty();
        if (existingOpt.isEmpty()) {
            return conflictAck(op, id, "Savings transaction not found on server", null);
        }
        SavingsTransaction existing = existingOpt.get();
        if (hasVersionConflict(op.expectedVersion(), existing.getVersion())) {
            return conflictAck(op, id, "Savings transaction modified on another device", serializeSavingsTransaction(existing));
        }
        if (op.operationType() == SyncOperationType.DELETE) {
            savingsGoalService.deleteTransaction(userId, id);
            return appliedAck(op, id, existing.getVersion(), null);
        }
        savingsGoalService.updateTransaction(userId, id, new SavingsTransactionRequest(
                decimal(p.get("amount")),
                p.get("transactionDate") != null ? date(p.get("transactionDate")) : null,
                PaymentMode.valueOf(str(p.get("paymentMode"))),
                optStr(p.get("note"))
        ));
        SavingsTransaction updated = savingsTransactionRepository.findByIdAndUserId(id, userId).orElseThrow();
        return appliedAck(op, id, updated.getVersion(), serializeSavingsTransaction(updated));
    }

    private SyncPushResponse.SyncPushAckDto handleWeeklyReviewOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Map<String, Object> p
    ) {
        LocalDate weekStart = DateUtil.toWeekMonday(date(p.get("weekStartDate")));
        Optional<WeeklyReview> existing = weeklyReviewRepository.findByUserIdAndWeekStartDate(userId, weekStart);
        if (existing.isPresent() && hasVersionConflict(op.expectedVersion(), existing.get().getVersion())) {
            return conflictAck(op, existing.get().getId(), "Weekly review modified on another device", serializeWeeklyReview(existing.get()));
        }
        weeklyLifeReportService.saveReview(userId, new SaveWeeklyReviewRequest(
                weekStart,
                optStr(p.get("wentWell")),
                optStr(p.get("lessonsLearned")),
                optStr(p.get("challenges")),
                optStr(p.get("improvements")),
                optStr(p.get("nextWeekPriorities")),
                optStr(p.get("personalNotes")),
                p.get("satisfactionRating") != null ? intVal(p.get("satisfactionRating"), 3) : null
        ));
        WeeklyReview saved = weeklyReviewRepository.findByUserIdAndWeekStartDate(userId, weekStart).orElseThrow();
        return appliedAck(op, saved.getId(), saved.getVersion(), serializeWeeklyReview(saved));
    }

    private SyncPushResponse.SyncPushAckDto handleCalendarEventOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Long id, Map<String, Object> p, Map<String, Long> tempMap
    ) {
        if (op.operationType() == SyncOperationType.CREATE) {
            var dto = unifiedCalendarService.createPersonalEvent(userId, new CreateCalendarEventRequest(
                    str(p.get("title")),
                    optStr(p.get("description")),
                    date(p.get("startDate")),
                    optStr(p.get("startTime")),
                    p.get("endDate") != null ? date(p.get("endDate")) : null,
                    optStr(p.get("endTime")),
                    optStr(p.get("category"))
            ));
            registerTempId(op.module(), op.recordId(), dto.sourceId(), tempMap);
            CalendarEvent saved = calendarEventRepository.findByIdAndUserId(dto.sourceId(), userId).orElseThrow();
            return appliedAck(op, saved.getId(), saved.getVersion(), serializeCalendarEvent(saved));
        }
        Optional<CalendarEvent> existingOpt = id != null ? calendarEventRepository.findByIdAndUserId(id, userId) : Optional.empty();
        if (existingOpt.isEmpty()) {
            return conflictAck(op, id, "Calendar event not found on server", null);
        }
        CalendarEvent existing = existingOpt.get();
        if (hasVersionConflict(op.expectedVersion(), existing.getVersion())) {
            return conflictAck(op, id, "Calendar event modified on another device", serializeCalendarEvent(existing));
        }
        if (op.operationType() == SyncOperationType.DELETE) {
            unifiedCalendarService.deletePersonalEvent(userId, id);
            return appliedAck(op, id, existing.getVersion(), null);
        }
        if ("TOGGLE".equals(optStr(p.get("action")))) {
            unifiedCalendarService.togglePersonalEvent(userId, id);
        } else {
            unifiedCalendarService.updatePersonalEvent(userId, id, new UpdateCalendarEventRequest(
                    str(p.get("title")),
                    optStr(p.get("description")),
                    date(p.get("startDate")),
                    optStr(p.get("startTime")),
                    p.get("endDate") != null ? date(p.get("endDate")) : null,
                    optStr(p.get("endTime")),
                    optStr(p.get("category")),
                    boolObj(p.get("completed"))
            ));
        }
        CalendarEvent updated = calendarEventRepository.findByIdAndUserId(id, userId).orElseThrow();
        return appliedAck(op, id, updated.getVersion(), serializeCalendarEvent(updated));
    }

    private SyncPushResponse.SyncPushAckDto handleUserPreferenceOp(
            Long userId, SyncPushRequest.SyncPushOperationDto op, Map<String, Object> p
    ) {
        User existing = userRepository.findById(userId).orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (hasVersionConflict(op.expectedVersion(), existing.getVersion())) {
            return conflictAck(op, userId, "User preferences modified on another device", serializeUserPreference(existing));
        }
        if (p.get("fullName") != null) {
            authService.updateProfile(userId, new UpdateProfileRequest(str(p.get("fullName"))));
        }
        if (p.get("tiffinRate") != null) {
            tiffinService.updateRate(userId, decimal(p.get("tiffinRate")));
        }
        User updated = userRepository.findById(userId).orElseThrow();
        return appliedAck(op, userId, updated.getVersion(), serializeUserPreference(updated));
    }

    private BatchResult fetchModuleBatch(SyncModule module, Long userId, Long afterId, int pageSize) {
        return switch (module) {
            case EXPENSE -> fetchGeneric(Expense.class, userId, afterId, pageSize, this::serializeExpense);
            case EXPENSE_CATEGORY -> fetchGeneric(ExpenseCategory.class, userId, afterId, pageSize, this::serializeCategory);
            case MONTHLY_BUDGET -> fetchGeneric(MonthlyBudget.class, userId, afterId, pageSize, this::serializeBudget);
            case RECURRING_BILL -> fetchGeneric(RecurringBill.class, userId, afterId, pageSize, this::serializeBill);
            case TIFFIN_ENTRY -> fetchGeneric(TiffinEntry.class, userId, afterId, pageSize, this::serializeTiffin);
            case DAILY_LOG -> fetchGeneric(DailyLog.class, userId, afterId, pageSize, this::serializeDailyLog);
            case DAILY_TARGET -> fetchGeneric(DailyTarget.class, userId, afterId, pageSize, this::serializeTarget);
            case TARGET_COMPLETION -> fetchGeneric(TargetCompletion.class, userId, afterId, pageSize, this::serializeTargetCompletion);
            case WEEKLY_LEARNING -> fetchGeneric(WeeklyLearningItem.class, userId, afterId, pageSize, this::serializeLearning);
            case DUE_ENTRY -> fetchGeneric(DueEntry.class, userId, afterId, pageSize, this::serializeDue);
            case DUE_REPAYMENT -> fetchGeneric(DueRepayment.class, userId, afterId, pageSize, this::serializeDueRepayment);
            case EMI_PLAN -> fetchGeneric(EmiPlan.class, userId, afterId, pageSize, this::serializeEmiPlan);
            case EMI_PAYMENT -> fetchGeneric(EmiPayment.class, userId, afterId, pageSize, this::serializeEmiPayment);
            case SAVINGS_GOAL -> fetchGeneric(SavingsGoal.class, userId, afterId, pageSize, this::serializeSavingsGoal);
            case SAVINGS_TRANSACTION -> fetchGeneric(SavingsTransaction.class, userId, afterId, pageSize, this::serializeSavingsTransaction);
            case WEEKLY_REVIEW -> fetchGeneric(WeeklyReview.class, userId, afterId, pageSize, this::serializeWeeklyReview);
            case CALENDAR_EVENT -> fetchGeneric(CalendarEvent.class, userId, afterId, pageSize, this::serializeCalendarEvent);
            case USER_PREFERENCE -> {
                List<Map<String, Object>> list = afterId == 0L
                        ? userRepository.findById(userId).map(this::serializeUserPreference).map(List::of).orElse(List.of())
                        : List.of();
                yield new BatchResult(list, userId, false);
            }
        };
    }

    private <T> BatchResult fetchGeneric(
            Class<T> entityClass,
            Long userId,
            Long afterId,
            int pageSize,
            java.util.function.Function<T, Map<String, Object>> mapper
    ) {
        String jpql = "SELECT e FROM " + entityClass.getSimpleName()
                + " e WHERE e.userId = :userId AND e.id > :afterId ORDER BY e.id ASC";
        List<T> rows = entityManager.createQuery(jpql, entityClass)
                .setParameter("userId", userId)
                .setParameter("afterId", afterId)
                .setMaxResults(pageSize + 1)
                .getResultList();

        boolean hasMore = rows.size() > pageSize;
        List<T> slice = hasMore ? rows.subList(0, pageSize) : rows;
        List<Map<String, Object>> records = slice.stream().map(mapper).toList();
        Long nextAfterId = records.isEmpty() ? afterId : longObj(records.get(records.size() - 1).get("id"));
        return new BatchResult(records, nextAfterId, hasMore);
    }

    private Map<String, Object> loadSerializedRecord(SyncModule module, Long userId, Long recordId) {
        return switch (module) {
            case EXPENSE -> expenseRepository.findByIdAndUserId(recordId, userId).map(this::serializeExpense).orElse(null);
            case EXPENSE_CATEGORY -> expenseCategoryRepository.findByIdAndUserId(recordId, userId).map(this::serializeCategory).orElse(null);
            case MONTHLY_BUDGET -> monthlyBudgetRepository.findById(recordId).filter(b -> userId.equals(b.getUserId())).map(this::serializeBudget).orElse(null);
            case RECURRING_BILL -> recurringBillRepository.findByIdAndUserId(recordId, userId).map(this::serializeBill).orElse(null);
            case TIFFIN_ENTRY -> tiffinEntryRepository.findById(recordId).filter(t -> userId.equals(t.getUserId())).map(this::serializeTiffin).orElse(null);
            case DAILY_LOG -> dailyLogRepository.findByIdAndUserId(recordId, userId).map(this::serializeDailyLog).orElse(null);
            case DAILY_TARGET -> dailyTargetRepository.findByIdAndUserId(recordId, userId).map(this::serializeTarget).orElse(null);
            case TARGET_COMPLETION -> targetCompletionRepository.findById(recordId).filter(c -> userId.equals(c.getUserId())).map(this::serializeTargetCompletion).orElse(null);
            case WEEKLY_LEARNING -> learningRepository.findByIdAndUserId(recordId, userId).map(this::serializeLearning).orElse(null);
            case DUE_ENTRY -> dueEntryRepository.findByIdAndUserId(recordId, userId).map(this::serializeDue).orElse(null);
            case DUE_REPAYMENT -> dueRepaymentRepository.findByIdAndUserId(recordId, userId).map(this::serializeDueRepayment).orElse(null);
            case EMI_PLAN -> emiPlanRepository.findByIdAndUserId(recordId, userId).map(this::serializeEmiPlan).orElse(null);
            case EMI_PAYMENT -> emiPaymentRepository.findById(recordId).filter(p -> userId.equals(p.getUserId())).map(this::serializeEmiPayment).orElse(null);
            case SAVINGS_GOAL -> savingsGoalRepository.findByIdAndUserId(recordId, userId).map(this::serializeSavingsGoal).orElse(null);
            case SAVINGS_TRANSACTION -> savingsTransactionRepository.findByIdAndUserId(recordId, userId).map(this::serializeSavingsTransaction).orElse(null);
            case WEEKLY_REVIEW -> weeklyReviewRepository.findById(recordId).filter(r -> userId.equals(r.getUserId())).map(this::serializeWeeklyReview).orElse(null);
            case CALENDAR_EVENT -> calendarEventRepository.findByIdAndUserId(recordId, userId).map(this::serializeCalendarEvent).orElse(null);
            case USER_PREFERENCE -> userRepository.findById(userId).map(this::serializeUserPreference).orElse(null);
        };
    }

    // Serialization helpers (explicit fields, never exposing sensitive password hashes or credentials)
    private Map<String, Object> serializeUserPreference(User u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId());
        m.put("userId", u.getId());
        m.put("email", u.getEmail());
        m.put("fullName", u.getFullName());
        m.put("monthlyBudget", u.getMonthlyBudget());
        m.put("tiffinRate", u.getTiffinRate());
        m.put("duesUnlocked", u.isDuesUnlocked());
        m.put("version", u.getVersion());
        return m;
    }

    private Map<String, Object> serializeExpense(Expense e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("userId", e.getUserId());
        m.put("amount", e.getAmount());
        m.put("category", e.getCategory());
        m.put("paymentMode", e.getPaymentMode().name());
        m.put("note", e.getNote());
        m.put("spentDate", e.getSpentDate() != null ? e.getSpentDate().toString() : null);
        m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : null);
        m.put("version", e.getVersion());
        return m;
    }

    private Map<String, Object> serializeCategory(ExpenseCategory c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("userId", c.getUserId());
        m.put("name", c.getName());
        m.put("createdAt", c.getCreatedAt() != null ? c.getCreatedAt().toString() : null);
        m.put("version", c.getVersion());
        return m;
    }

    private Map<String, Object> serializeBudget(MonthlyBudget b) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", b.getId());
        m.put("userId", b.getUserId());
        m.put("budgetMonth", b.getBudgetMonth());
        m.put("amount", b.getAmount());
        m.put("updatedAt", b.getUpdatedAt() != null ? b.getUpdatedAt().toString() : null);
        m.put("version", b.getVersion());
        return m;
    }

    private Map<String, Object> serializeBill(RecurringBill b) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", b.getId());
        m.put("userId", b.getUserId());
        m.put("title", b.getTitle());
        m.put("amount", b.getAmount());
        m.put("category", b.getCategory());
        m.put("paymentMode", b.getPaymentMode().name());
        m.put("dueDay", b.getDueDay());
        m.put("lastLoggedMonth", b.getLastLoggedMonth());
        m.put("createdAt", b.getCreatedAt() != null ? b.getCreatedAt().toString() : null);
        m.put("version", b.getVersion());
        return m;
    }

    private Map<String, Object> serializeTiffin(TiffinEntry t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("userId", t.getUserId());
        m.put("entryDate", t.getEntryDate() != null ? t.getEntryDate().toString() : null);
        m.put("lunchReceived", t.isLunchReceived());
        m.put("lunchTime", t.getLunchTime());
        m.put("lunchNote", t.getLunchNote());
        m.put("lunchPrice", t.getLunchPrice());
        m.put("dinnerReceived", t.isDinnerReceived());
        m.put("dinnerTime", t.getDinnerTime());
        m.put("dinnerNote", t.getDinnerNote());
        m.put("dinnerPrice", t.getDinnerPrice());
        m.put("updatedAt", t.getUpdatedAt() != null ? t.getUpdatedAt().toString() : null);
        m.put("version", t.getVersion());
        return m;
    }

    private Map<String, Object> serializeDailyLog(DailyLog l) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", l.getId());
        m.put("userId", l.getUserId());
        m.put("logDate", l.getLogDate() != null ? l.getLogDate().toString() : null);
        m.put("tag", l.getTag().name());
        m.put("summary", l.getSummary());
        m.put("timeSlot", l.getTimeSlot() != null ? l.getTimeSlot().name() : null);
        m.put("createdAt", l.getCreatedAt() != null ? l.getCreatedAt().toString() : null);
        m.put("version", l.getVersion());
        return m;
    }

    private Map<String, Object> serializeTarget(DailyTarget t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("userId", t.getUserId());
        m.put("title", t.getTitle());
        m.put("category", t.getCategory());
        m.put("frequency", t.getFrequency().name());
        m.put("daysOfWeek", t.getDaysOfWeek());
        m.put("targetDate", t.getTargetDate() != null ? t.getTargetDate().toString() : null);
        m.put("isActive", t.isActive());
        m.put("sortOrder", t.getSortOrder());
        m.put("createdAt", t.getCreatedAt() != null ? t.getCreatedAt().toString() : null);
        m.put("version", t.getVersion());
        return m;
    }

    private Map<String, Object> serializeTargetCompletion(TargetCompletion c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("targetId", c.getTargetId());
        m.put("userId", c.getUserId());
        m.put("completedDate", c.getCompletedDate() != null ? c.getCompletedDate().toString() : null);
        m.put("isCompleted", c.isCompleted());
        m.put("updatedAt", c.getUpdatedAt() != null ? c.getUpdatedAt().toString() : null);
        m.put("version", c.getVersion());
        return m;
    }

    private Map<String, Object> serializeLearning(WeeklyLearningItem w) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", w.getId());
        m.put("userId", w.getUserId());
        m.put("weekStartDate", w.getWeekStartDate() != null ? w.getWeekStartDate().toString() : null);
        m.put("title", w.getTitle());
        m.put("itemType", w.getItemType().name());
        m.put("unitLabel", w.getUnitLabel());
        m.put("targetUnits", w.getTargetUnits());
        m.put("completedUnits", w.getCompletedUnits());
        m.put("status", w.getStatus().name());
        m.put("notes", w.getNotes());
        m.put("updatedAt", w.getUpdatedAt() != null ? w.getUpdatedAt().toString() : null);
        m.put("version", w.getVersion());
        return m;
    }

    private Map<String, Object> serializeDue(DueEntry d) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", d.getId());
        m.put("userId", d.getUserId());
        m.put("type", d.getType().name());
        m.put("personName", d.getPersonName());
        m.put("amount", d.getAmount());
        m.put("transactionDate", d.getTransactionDate() != null ? d.getTransactionDate().toString() : null);
        m.put("dueDate", d.getDueDate() != null ? d.getDueDate().toString() : null);
        m.put("paymentMode", d.getPaymentMode().name());
        m.put("description", d.getDescription());
        m.put("createdAt", d.getCreatedAt() != null ? d.getCreatedAt().toString() : null);
        m.put("version", d.getVersion());
        return m;
    }

    private Map<String, Object> serializeDueRepayment(DueRepayment r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("dueId", r.getDueId());
        m.put("userId", r.getUserId());
        m.put("amount", r.getAmount());
        m.put("repaymentDate", r.getRepaymentDate() != null ? r.getRepaymentDate().toString() : null);
        m.put("paymentMode", r.getPaymentMode().name());
        m.put("note", r.getNote());
        m.put("recordType", r.getRecordType());
        m.put("createdAt", r.getCreatedAt() != null ? r.getCreatedAt().toString() : null);
        m.put("version", r.getVersion());
        return m;
    }

    private Map<String, Object> serializeEmiPlan(EmiPlan p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId());
        m.put("userId", p.getUserId());
        m.put("title", p.getTitle());
        m.put("monthlyAmount", p.getMonthlyAmount());
        m.put("startMonth", p.getStartMonth());
        m.put("totalMonths", p.getTotalMonths());
        m.put("dueDay", p.getDueDay());
        m.put("paymentMode", p.getPaymentMode().name());
        m.put("description", p.getDescription());
        m.put("createdAt", p.getCreatedAt() != null ? p.getCreatedAt().toString() : null);
        m.put("version", p.getVersion());
        return m;
    }

    private Map<String, Object> serializeEmiPayment(EmiPayment p) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId());
        m.put("emiId", p.getEmiId());
        m.put("userId", p.getUserId());
        m.put("paidMonth", p.getPaidMonth());
        m.put("paidDate", p.getPaidDate() != null ? p.getPaidDate().toString() : null);
        m.put("amount", p.getAmount());
        m.put("createdAt", p.getCreatedAt() != null ? p.getCreatedAt().toString() : null);
        m.put("version", p.getVersion());
        return m;
    }

    private Map<String, Object> serializeSavingsGoal(SavingsGoal g) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", g.getId());
        m.put("userId", g.getUserId());
        m.put("name", g.getName());
        m.put("targetAmount", g.getTargetAmount());
        m.put("deadline", g.getDeadline() != null ? g.getDeadline().toString() : null);
        m.put("category", g.getCategory());
        m.put("description", g.getDescription());
        m.put("status", g.getStatus().name());
        m.put("createdAt", g.getCreatedAt() != null ? g.getCreatedAt().toString() : null);
        m.put("updatedAt", g.getUpdatedAt() != null ? g.getUpdatedAt().toString() : null);
        m.put("version", g.getVersion());
        return m;
    }

    private Map<String, Object> serializeSavingsTransaction(SavingsTransaction t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("goalId", t.getGoalId());
        m.put("userId", t.getUserId());
        m.put("type", t.getType().name());
        m.put("amount", t.getAmount());
        m.put("transactionDate", t.getTransactionDate() != null ? t.getTransactionDate().toString() : null);
        m.put("paymentMode", t.getPaymentMode().name());
        m.put("note", t.getNote());
        m.put("createdAt", t.getCreatedAt() != null ? t.getCreatedAt().toString() : null);
        m.put("version", t.getVersion());
        return m;
    }

    private Map<String, Object> serializeWeeklyReview(WeeklyReview r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("userId", r.getUserId());
        m.put("weekStartDate", r.getWeekStartDate() != null ? r.getWeekStartDate().toString() : null);
        m.put("wentWell", r.getWentWell());
        m.put("lessonsLearned", r.getLessonsLearned());
        m.put("challenges", r.getChallenges());
        m.put("improvements", r.getImprovements());
        m.put("nextWeekPriorities", r.getNextWeekPriorities());
        m.put("personalNotes", r.getPersonalNotes());
        m.put("satisfactionRating", r.getSatisfactionRating());
        m.put("createdAt", r.getCreatedAt() != null ? r.getCreatedAt().toString() : null);
        m.put("updatedAt", r.getUpdatedAt() != null ? r.getUpdatedAt().toString() : null);
        m.put("version", r.getVersion());
        return m;
    }

    private Map<String, Object> serializeCalendarEvent(CalendarEvent e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("userId", e.getUserId());
        m.put("title", e.getTitle());
        m.put("description", e.getDescription());
        m.put("startDate", e.getStartDate() != null ? e.getStartDate().toString() : null);
        m.put("startTime", e.getStartTime());
        m.put("endDate", e.getEndDate() != null ? e.getEndDate().toString() : null);
        m.put("endTime", e.getEndTime());
        m.put("category", e.getCategory());
        m.put("completed", e.isCompleted());
        m.put("createdAt", e.getCreatedAt() != null ? e.getCreatedAt().toString() : null);
        m.put("updatedAt", e.getUpdatedAt() != null ? e.getUpdatedAt().toString() : null);
        m.put("version", e.getVersion());
        return m;
    }

    private void registerTempId(SyncModule module, Long clientRecordId, Long serverRecordId, Map<String, Long> tempMap) {
        if (clientRecordId != null && clientRecordId < 0 && serverRecordId != null) {
            tempMap.put(module.name() + ":" + clientRecordId, serverRecordId);
        }
    }

    private Long resolveId(SyncModule module, Long rawId, Map<String, Long> tempMap) {
        if (rawId == null || rawId >= 0) {
            return rawId;
        }
        return tempMap.getOrDefault(module.name() + ":" + rawId, rawId);
    }

    private boolean hasVersionConflict(Long expectedVersion, Long currentVersion) {
        return expectedVersion != null && currentVersion != null && !expectedVersion.equals(currentVersion);
    }

    private SyncPushResponse.SyncPushAckDto appliedAck(
            SyncPushRequest.SyncPushOperationDto op, Long serverId, Long version, Map<String, Object> serverRecord
    ) {
        return new SyncPushResponse.SyncPushAckDto(
                op.operationId(), op.module(), op.recordId(), serverId, version, "APPLIED", null, serverRecord
        );
    }

    private SyncPushResponse.SyncPushAckDto conflictAck(
            SyncPushRequest.SyncPushOperationDto op, Long serverId, String message, Map<String, Object> serverRecord
    ) {
        return new SyncPushResponse.SyncPushAckDto(
                op.operationId(), op.module(), op.recordId(), serverId, null, "CONFLICT", message, serverRecord
        );
    }

    private int clampBatchSize(Integer limitInput) {
        if (limitInput == null || limitInput <= 0) return DEFAULT_BATCH_SIZE;
        return Math.min(limitInput, MAX_BATCH_SIZE);
    }

    private String str(Object v) {
        if (v == null) throw new IllegalArgumentException("Missing required field");
        return String.valueOf(v);
    }

    private String optStr(Object v) {
        if (v == null) return null;
        String s = String.valueOf(v);
        return s.isBlank() ? null : s;
    }

    private BigDecimal decimal(Object v) {
        if (v == null) throw new IllegalArgumentException("Missing numeric amount");
        return new BigDecimal(String.valueOf(v));
    }

    private LocalDate date(Object v) {
        if (v == null) throw new IllegalArgumentException("Missing date value");
        return LocalDate.parse(String.valueOf(v));
    }

    private int intVal(Object v, int fallback) {
        if (v == null) return fallback;
        return ((Number) v).intValue();
    }

    private Long longObj(Object v) {
        if (v == null) return null;
        return ((Number) v).longValue();
    }

    private boolean boolVal(Object v) {
        return Boolean.TRUE.equals(v);
    }

    private Boolean boolObj(Object v) {
        return v instanceof Boolean b ? b : null;
    }

    private record BatchResult(List<Map<String, Object>> records, Long nextAfterId, boolean hasMore) {}
}
