package com.dinfolio.weeklyreview;

import com.dinfolio.analytics.dto.CategorySpendDto;
import com.dinfolio.analytics.dto.DailySpendDto;
import com.dinfolio.common.DateUtil;
import com.dinfolio.dailylog.DailyLog;
import com.dinfolio.dailylog.DailyLogRepository;
import com.dinfolio.expense.ExpenseRepository;
import com.dinfolio.learning.LearningService;
import com.dinfolio.learning.LearningStatus;
import com.dinfolio.learning.dto.LearningItemDto;
import com.dinfolio.learning.dto.WeeklyLearningResponse;
import com.dinfolio.savings.SavingsTransaction;
import com.dinfolio.savings.SavingsTransactionRepository;
import com.dinfolio.savings.SavingsTransactionType;
import com.dinfolio.sync.SyncChangeRecorder;
import com.dinfolio.sync.SyncModule;
import com.dinfolio.target.DailyTarget;
import com.dinfolio.target.DailyTargetRepository;
import com.dinfolio.target.TargetCompletion;
import com.dinfolio.target.TargetCompletionRepository;
import com.dinfolio.weeklyreview.dto.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class WeeklyLifeReportService {

    private final ExpenseRepository expenseRepository;
    private final DailyTargetRepository targetRepository;
    private final TargetCompletionRepository completionRepository;
    private final DailyLogRepository dailyLogRepository;
    private final LearningService learningService;
    private final SavingsTransactionRepository savingsTransactionRepository;
    private final WeeklyReviewRepository weeklyReviewRepository;
    private final SyncChangeRecorder syncChangeRecorder;

    public WeeklyLifeReportService(
            ExpenseRepository expenseRepository,
            DailyTargetRepository targetRepository,
            TargetCompletionRepository completionRepository,
            DailyLogRepository dailyLogRepository,
            LearningService learningService,
            SavingsTransactionRepository savingsTransactionRepository,
            WeeklyReviewRepository weeklyReviewRepository,
            SyncChangeRecorder syncChangeRecorder
    ) {
        this.expenseRepository = expenseRepository;
        this.targetRepository = targetRepository;
        this.completionRepository = completionRepository;
        this.dailyLogRepository = dailyLogRepository;
        this.learningService = learningService;
        this.savingsTransactionRepository = savingsTransactionRepository;
        this.weeklyReviewRepository = weeklyReviewRepository;
        this.syncChangeRecorder = syncChangeRecorder;
    }

    @Transactional(readOnly = true)
    public WeeklyReviewOverviewResponse getOverview(Long userId, LocalDate weekStartInput) {
        return getOverview(userId, weekStartInput, DateUtil.todayIst());
    }

    @Transactional(readOnly = true)
    public WeeklyReviewOverviewResponse getOverview(Long userId, LocalDate weekStartInput, LocalDate todayIst) {
        LocalDate weekStart = DateUtil.toWeekMonday(weekStartInput != null ? weekStartInput : todayIst);
        WeeklyReportDto report = buildReport(userId, weekStart, todayIst);
        WeeklyReviewDto review = weeklyReviewRepository.findByUserIdAndWeekStartDate(userId, weekStart)
                .map(this::toReviewDto)
                .orElse(null);
        return new WeeklyReviewOverviewResponse(report, review);
    }

    @Transactional
    public WeeklyReviewDto saveReview(Long userId, SaveWeeklyReviewRequest request) {
        LocalDate weekStart = DateUtil.toWeekMonday(
                request.weekStartDate() != null ? request.weekStartDate() : DateUtil.todayIst()
        );
        WeeklyReview review = weeklyReviewRepository.findByUserIdAndWeekStartDate(userId, weekStart)
                .orElseGet(() -> new WeeklyReview(userId, weekStart));

        review.setWentWell(trimToNull(request.wentWell()));
        review.setLessonsLearned(trimToNull(request.lessonsLearned()));
        review.setChallenges(trimToNull(request.challenges()));
        review.setImprovements(trimToNull(request.improvements()));
        review.setNextWeekPriorities(trimToNull(request.nextWeekPriorities()));
        review.setPersonalNotes(trimToNull(request.personalNotes()));
        review.setSatisfactionRating(request.satisfactionRating());
        review.setUpdatedAt(Instant.now());

        if (review.getId() != null) {
            review.bumpVersion();
        }
        review = weeklyReviewRepository.save(review);
        syncChangeRecorder.recordUpsert(userId, SyncModule.WEEKLY_REVIEW, review.getId(), review.getVersion());
        return toReviewDto(review);
    }

    @Transactional(readOnly = true)
    public List<WeeklyReviewDto> getReviewHistory(Long userId) {
        return weeklyReviewRepository.findByUserIdOrderByWeekStartDateDesc(userId).stream()
                .map(this::toReviewDto)
                .toList();
    }

    @Transactional(readOnly = true)
    public byte[] exportWeeklyReportCsv(Long userId, LocalDate weekStartInput) {
        WeeklyReviewOverviewResponse overview = getOverview(userId, weekStartInput);
        WeeklyReportDto r = overview.report();
        WeeklyReviewDto rev = overview.review();

        StringBuilder sb = new StringBuilder();
        sb.append("Section,Metric,Value\n");
        sb.append("Week,Period,").append(r.weekStartDate()).append(" to ").append(r.weekEndDate()).append("\n");
        sb.append("Week,Elapsed Days Evaluated,").append(r.elapsedDays()).append("\n");
        sb.append("Expenses,Total Weekly Expense,").append(r.totalExpense()).append("\n");
        sb.append("Expenses,Previous Week Comparison Expense,").append(r.previousWeekExpense()).append("\n");
        sb.append("Expenses,Expense Delta,").append(r.expenseDelta()).append("\n");
        sb.append("Expenses,Expense Change Pct,").append(r.expenseChangePct() != null ? r.expenseChangePct() + "%" : "N/A").append("\n");
        sb.append("Expenses,Daily Average Spending,").append(r.dailyAverageExpense()).append("\n");
        sb.append("Expenses,Highest Spending Category,").append(escapeCsv(r.highestSpendingCategory())).append("\n");
        sb.append("Habits,Scheduled Count,").append(r.totalScheduledHabits()).append("\n");
        sb.append("Habits,Completed Count,").append(r.totalCompletedHabits()).append("\n");
        sb.append("Habits,Completion Pct,").append(r.habitCompletionPct()).append("%\n");
        sb.append("Activities,Total Logged,").append(r.totalActivitiesLogged()).append("\n");
        sb.append("Learning,Goals Count,").append(r.learningGoalCount()).append("\n");
        sb.append("Learning,Completed Goals,").append(r.completedLearningGoals()).append("\n");
        sb.append("Learning,Completion Pct,").append(r.learningCompletionPct()).append("%\n");
        sb.append("Savings,Contributions,").append(r.savingsContributions()).append("\n");
        sb.append("Savings,Withdrawals,").append(r.savingsWithdrawals()).append("\n");
        sb.append("Savings,Net Savings,").append(r.netSavings()).append("\n\n");

        sb.append("Daily Expense Date,Amount (INR)\n");
        for (DailySpendDto day : r.dailyExpenseTrend()) {
            sb.append(day.date()).append(",").append(day.dailyTotal()).append("\n");
        }
        sb.append("\nCategory,Amount (INR),Count,Share Pct\n");
        for (CategorySpendDto cat : r.categoryBreakdown()) {
            sb.append(escapeCsv(cat.category())).append(",")
                    .append(cat.totalAmount()).append(",")
                    .append(cat.transactionCount()).append(",")
                    .append(cat.percentage()).append("%\n");
        }
        sb.append("\nHabit Title,Category,Scheduled,Completed,Missed,Completion Pct\n");
        for (WeeklyReportDto.HabitPerformanceDto h : r.habitBreakdown()) {
            sb.append(escapeCsv(h.title())).append(",")
                    .append(escapeCsv(h.category())).append(",")
                    .append(h.scheduledCount()).append(",")
                    .append(h.completedCount()).append(",")
                    .append(h.missedCount()).append(",")
                    .append(h.completionPct()).append("%\n");
        }
        if (rev != null) {
            sb.append("\nPersonal Review Field,Content\n");
            sb.append("Satisfaction Rating,").append(rev.satisfactionRating() != null ? rev.satisfactionRating() + "/5" : "").append("\n");
            sb.append("Went Well,").append(escapeCsv(rev.wentWell())).append("\n");
            sb.append("Lessons Learned,").append(escapeCsv(rev.lessonsLearned())).append("\n");
            sb.append("Challenges,").append(escapeCsv(rev.challenges())).append("\n");
            sb.append("Improvements,").append(escapeCsv(rev.improvements())).append("\n");
            sb.append("Next Week Priorities,").append(escapeCsv(rev.nextWeekPriorities())).append("\n");
            sb.append("Personal Notes,").append(escapeCsv(rev.personalNotes())).append("\n");
        }

        return sb.toString().getBytes(StandardCharsets.UTF_8);
    }

    public WeeklyReportDto buildReport(Long userId, LocalDate weekStart, LocalDate todayIst) {
        LocalDate weekEnd = weekStart.plusDays(6);
        LocalDate prevWeekStart = weekStart.minusWeeks(1);
        LocalDate currentWeekStart = DateUtil.toWeekMonday(todayIst);

        boolean isCurrentWeek = weekStart.equals(currentWeekStart);
        boolean isFutureWeek = weekStart.isAfter(currentWeekStart);
        int elapsedDays = isFutureWeek ? 0 : (isCurrentWeek ? (int) ChronoUnit.DAYS.between(weekStart, todayIst) + 1 : 7);
        LocalDate evalEnd = isFutureWeek ? weekStart.minusDays(1) : (isCurrentWeek ? todayIst : weekEnd);
        LocalDate prevEvalEnd = isFutureWeek ? prevWeekStart.minusDays(1) : prevWeekStart.plusDays(elapsedDays - 1);

        // 1. Expenses
        BigDecimal totalExpense = BigDecimal.ZERO;
        BigDecimal previousWeekExpense = BigDecimal.ZERO;
        List<CategorySpendDto> categoryBreakdown = new ArrayList<>();
        Map<LocalDate, BigDecimal> dailyExpenseMap = new HashMap<>();

        if (!isFutureWeek) {
            totalExpense = nonNull(expenseRepository.sumAmountByDateRange(userId, weekStart, evalEnd));
            previousWeekExpense = nonNull(expenseRepository.sumAmountByDateRange(userId, prevWeekStart, prevEvalEnd));

            List<Object[]> rawCats = expenseRepository.sumAmountByCategoryBetween(userId, weekStart, evalEnd);
            for (Object[] row : rawCats) {
                String cat = String.valueOf(row[0]);
                BigDecimal amt = (BigDecimal) row[1];
                long cnt = ((Number) row[2]).longValue();
                double pct = totalExpense.compareTo(BigDecimal.ZERO) > 0
                        ? round1(amt.divide(totalExpense, 4, RoundingMode.HALF_UP).multiply(BigDecimal.valueOf(100)).doubleValue())
                        : 0.0;
                categoryBreakdown.add(new CategorySpendDto(cat, amt, cnt, pct));
            }

            for (Object[] row : expenseRepository.sumAmountByDateBetween(userId, weekStart, evalEnd)) {
                dailyExpenseMap.put((LocalDate) row[0], (BigDecimal) row[1]);
            }
        }

        BigDecimal expenseDelta = totalExpense.subtract(previousWeekExpense);
        Double expenseChangePct = null;
        if (!isFutureWeek && previousWeekExpense.compareTo(BigDecimal.ZERO) > 0) {
            expenseChangePct = round1(
                    expenseDelta.divide(previousWeekExpense, 4, RoundingMode.HALF_UP)
                            .multiply(BigDecimal.valueOf(100))
                            .doubleValue()
            );
        }

        BigDecimal dailyAverageExpense = elapsedDays > 0
                ? totalExpense.divide(BigDecimal.valueOf(elapsedDays), 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO;

        String highestCategory = categoryBreakdown.isEmpty() ? null : categoryBreakdown.get(0).category();
        BigDecimal highestCategoryAmount = categoryBreakdown.isEmpty() ? BigDecimal.ZERO : categoryBreakdown.get(0).totalAmount();

        List<DailySpendDto> dailyTrend = new ArrayList<>();
        for (int i = 0; i < 7; i++) {
            LocalDate day = weekStart.plusDays(i);
            dailyTrend.add(new DailySpendDto(day, dailyExpenseMap.getOrDefault(day, BigDecimal.ZERO)));
        }

        // 2. Habits
        int totalScheduledHabits = 0;
        int totalCompletedHabits = 0;
        List<WeeklyReportDto.HabitPerformanceDto> habitBreakdown = new ArrayList<>();

        if (!isFutureWeek) {
            List<DailyTarget> targets = targetRepository.findByUserIdOrderByIsActiveDescSortOrderAscIdAsc(userId);
            List<TargetCompletion> completions = completionRepository.findByUserIdAndIsCompletedTrueAndCompletedDateBetween(
                    userId, weekStart, evalEnd
            );
            Map<Long, Set<LocalDate>> completedDatesByTarget = new HashMap<>();
            for (TargetCompletion c : completions) {
                completedDatesByTarget.computeIfAbsent(c.getTargetId(), k -> new HashSet<>()).add(c.getCompletedDate());
            }

            for (DailyTarget target : targets) {
                Set<LocalDate> doneDates = completedDatesByTarget.getOrDefault(target.getId(), Set.of());
                int scheduled = 0;
                int completed = 0;

                LocalDate cursor = weekStart;
                while (!cursor.isAfter(evalEnd)) {
                    boolean wasDone = doneDates.contains(cursor);
                    boolean isScheduled = (target.isActive() && target.isScheduledFor(cursor)) || wasDone;
                    if (isScheduled) {
                        scheduled++;
                        if (wasDone) {
                            completed++;
                        }
                    }
                    cursor = cursor.plusDays(1);
                }

                if (scheduled > 0) {
                    int missed = Math.max(0, scheduled - completed);
                    double pct = round1(((double) completed / scheduled) * 100.0);
                    habitBreakdown.add(new WeeklyReportDto.HabitPerformanceDto(
                            target.getId(),
                            target.getTitle(),
                            target.getCategory(),
                            scheduled,
                            completed,
                            missed,
                            pct
                    ));
                    totalScheduledHabits += scheduled;
                    totalCompletedHabits += completed;
                }
            }
        }

        double habitCompletionPct = totalScheduledHabits > 0
                ? round1(((double) totalCompletedHabits / totalScheduledHabits) * 100.0)
                : 0.0;

        WeeklyReportDto.HabitPerformanceDto bestHabit = habitBreakdown.stream()
                .filter(h -> h.completedCount() > 0)
                .max(Comparator.comparingDouble(WeeklyReportDto.HabitPerformanceDto::completionPct)
                        .thenComparingInt(WeeklyReportDto.HabitPerformanceDto::completedCount))
                .orElse(null);

        WeeklyReportDto.HabitPerformanceDto mostMissedHabit = habitBreakdown.stream()
                .filter(h -> h.missedCount() > 0)
                .max(Comparator.comparingInt(WeeklyReportDto.HabitPerformanceDto::missedCount)
                        .thenComparing(Comparator.comparingDouble(WeeklyReportDto.HabitPerformanceDto::completionPct).reversed()))
                .orElse(null);

        // 3. Daily Activity Logs
        List<DailyLog> logs = dailyLogRepository.findByUserIdAndLogDateBetweenOrderByLogDateAscCreatedAtAsc(
                userId, weekStart, weekEnd
        );
        int totalActivitiesLogged = logs.size();
        Map<String, Long> tagCounts = logs.stream()
                .collect(Collectors.groupingBy(l -> l.getTag().name(), Collectors.counting()));
        List<WeeklyReportDto.ActivityTagSummaryDto> activityBreakdown = tagCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Long>comparingByValue().reversed().thenComparing(Map.Entry.comparingByKey()))
                .map(e -> new WeeklyReportDto.ActivityTagSummaryDto(
                        e.getKey(),
                        e.getValue(),
                        totalActivitiesLogged > 0 ? round1((double) e.getValue() / totalActivitiesLogged * 100.0) : 0.0
                ))
                .toList();

        // 4. Learning Goals
        WeeklyLearningResponse learningResp = learningService.getWeeklyItems(userId, weekStart);
        List<LearningItemDto> learningItems = learningResp.items();
        int learningGoalCount = learningItems.size();
        int completedLearningGoals = (int) learningItems.stream()
                .filter(i -> i.status() == LearningStatus.DONE || i.completedUnits() >= i.targetUnits())
                .count();
        double learningCompletionPct = learningResp.overallCoveragePct();

        // 5. Savings Activity
        List<SavingsTransaction> savingsTxs = savingsTransactionRepository
                .findByUserIdAndTransactionDateBetweenOrderByTransactionDateDescIdDesc(userId, weekStart, weekEnd);
        BigDecimal savingsContributions = BigDecimal.ZERO;
        BigDecimal savingsWithdrawals = BigDecimal.ZERO;
        int contributionCount = 0;
        int withdrawalCount = 0;
        for (SavingsTransaction tx : savingsTxs) {
            if (tx.getType() == SavingsTransactionType.CONTRIBUTION) {
                savingsContributions = savingsContributions.add(tx.getAmount());
                contributionCount++;
            } else {
                savingsWithdrawals = savingsWithdrawals.add(tx.getAmount());
                withdrawalCount++;
            }
        }
        BigDecimal netSavings = savingsContributions.subtract(savingsWithdrawals);

        // 6. Rule-Based Key Achievements & Attention Areas
        List<String> achievements = new ArrayList<>();
        List<String> attentionAreas = new ArrayList<>();

        if (!isFutureWeek) {
            if (expenseChangePct != null && expenseChangePct <= -10.0) {
                achievements.add(String.format("Reduced spending by %.1f%% compared to the same window last week.", Math.abs(expenseChangePct)));
            } else if (expenseChangePct != null && expenseChangePct >= 20.0) {
                attentionAreas.add(String.format("Spending increased by %.1f%% compared to the equivalent period last week.", expenseChangePct));
            }

            if (totalScheduledHabits > 0) {
                if (habitCompletionPct >= 80.0) {
                    achievements.add(String.format("Strong habit consistency at %.1f%% (%d/%d completed).", habitCompletionPct, totalCompletedHabits, totalScheduledHabits));
                } else if (habitCompletionPct < 50.0) {
                    attentionAreas.add(String.format("Habit completion dropped to %.1f%% (%d/%d completed).", habitCompletionPct, totalCompletedHabits, totalScheduledHabits));
                }
            }

            if (bestHabit != null && bestHabit.completionPct() >= 85.0) {
                achievements.add(String.format("Top habit consistency: %s (%.1f%%).", bestHabit.title(), bestHabit.completionPct()));
            }
            if (mostMissedHabit != null && mostMissedHabit.missedCount() >= 2) {
                attentionAreas.add(String.format("Most missed habit: %s (%d of %d missed).", mostMissedHabit.title(), mostMissedHabit.missedCount(), mostMissedHabit.scheduledCount()));
            }

            if (completedLearningGoals > 0) {
                achievements.add(String.format("Completed %d of %d weekly learning goals (%.1f%% overall).", completedLearningGoals, learningGoalCount, learningCompletionPct));
            } else if (learningGoalCount > 0 && learningCompletionPct < 30.0 && elapsedDays >= 4) {
                attentionAreas.add(String.format("Learning goals are at %.1f%% coverage across %d items.", learningCompletionPct, learningGoalCount));
            }

            if (netSavings.compareTo(BigDecimal.ZERO) > 0) {
                achievements.add("Net positive savings this week: ₹" + netSavings.toPlainString() + ".");
            } else if (netSavings.compareTo(BigDecimal.ZERO) < 0) {
                attentionAreas.add("Savings withdrawals exceeded contributions by ₹" + netSavings.abs().toPlainString() + ".");
            }

            if (totalActivitiesLogged >= 5) {
                achievements.add("Logged " + totalActivitiesLogged + " daily activities across your week.");
            } else if (elapsedDays >= 3 && totalActivitiesLogged == 0) {
                attentionAreas.add("No daily activities logged yet for this week.");
            }
        }

        return new WeeklyReportDto(
                weekStart,
                weekEnd,
                prevWeekStart,
                prevEvalEnd,
                elapsedDays,
                isCurrentWeek,
                isFutureWeek,
                totalExpense,
                previousWeekExpense,
                expenseDelta,
                expenseChangePct,
                dailyAverageExpense,
                highestCategory,
                highestCategoryAmount,
                categoryBreakdown,
                dailyTrend,
                totalScheduledHabits,
                totalCompletedHabits,
                habitCompletionPct,
                bestHabit,
                mostMissedHabit,
                habitBreakdown,
                totalActivitiesLogged,
                activityBreakdown,
                learningGoalCount,
                completedLearningGoals,
                learningCompletionPct,
                learningItems,
                savingsContributions,
                savingsWithdrawals,
                netSavings,
                contributionCount,
                withdrawalCount,
                achievements,
                attentionAreas
        );
    }

    private WeeklyReviewDto toReviewDto(WeeklyReview r) {
        return new WeeklyReviewDto(
                r.getId(),
                r.getWeekStartDate(),
                r.getWentWell(),
                r.getLessonsLearned(),
                r.getChallenges(),
                r.getImprovements(),
                r.getNextWeekPriorities(),
                r.getPersonalNotes(),
                r.getSatisfactionRating(),
                r.getCreatedAt(),
                r.getUpdatedAt()
        );
    }

    private BigDecimal nonNull(BigDecimal value) {
        return value != null ? value : BigDecimal.ZERO;
    }

    private double round1(double value) {
        return Math.round(value * 10.0) / 10.0;
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    private String escapeCsv(String val) {
        if (val == null) return "";
        if (val.contains(",") || val.contains("\"") || val.contains("\n")) {
            return "\"" + val.replace("\"", "\"\"") + "\"";
        }
        return val;
    }
}
