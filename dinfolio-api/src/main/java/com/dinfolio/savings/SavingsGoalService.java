package com.dinfolio.savings;

import com.dinfolio.common.DateUtil;
import com.dinfolio.savings.dto.*;
import com.dinfolio.sync.SyncChangeRecorder;
import com.dinfolio.sync.SyncModule;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class SavingsGoalService {

    private final SavingsGoalRepository goalRepository;
    private final SavingsTransactionRepository transactionRepository;
    private final SyncChangeRecorder syncChangeRecorder;

    public SavingsGoalService(
            SavingsGoalRepository goalRepository,
            SavingsTransactionRepository transactionRepository,
            SyncChangeRecorder syncChangeRecorder
    ) {
        this.goalRepository = goalRepository;
        this.transactionRepository = transactionRepository;
        this.syncChangeRecorder = syncChangeRecorder;
    }

    @Transactional(readOnly = true)
    public SavingsDashboardResponse getDashboard(Long userId) {
        return getDashboard(userId, DateUtil.todayIst());
    }

    @Transactional(readOnly = true)
    public SavingsDashboardResponse getDashboard(Long userId, LocalDate todayIst) {
        List<SavingsGoal> goals = goalRepository.findByUserIdOrderByCreatedAtDescIdDesc(userId);
        List<SavingsTransaction> allTransactions = transactionRepository.findByUserIdOrderByTransactionDateDescIdDesc(userId);

        Map<Long, List<SavingsTransaction>> txByGoal = allTransactions.stream()
                .collect(Collectors.groupingBy(SavingsTransaction::getGoalId));

        BigDecimal totalSaved = BigDecimal.ZERO;
        BigDecimal totalTarget = BigDecimal.ZERO;
        BigDecimal totalRemaining = BigDecimal.ZERO;
        int activeCount = 0;
        int completedCount = 0;
        int archivedCount = 0;

        List<SavingsGoalDto> goalDtos = new ArrayList<>();
        for (SavingsGoal goal : goals) {
            List<SavingsTransaction> goalTxs = txByGoal.getOrDefault(goal.getId(), List.of());
            SavingsGoalDto dto = toDto(goal, goalTxs, todayIst);
            goalDtos.add(dto);

            switch (dto.status()) {
                case ARCHIVED -> archivedCount++;
                case COMPLETED -> {
                    completedCount++;
                    totalSaved = totalSaved.add(dto.savedAmount());
                    totalTarget = totalTarget.add(dto.targetAmount());
                    totalRemaining = totalRemaining.add(dto.remainingAmount());
                }
                case ACTIVE -> {
                    activeCount++;
                    totalSaved = totalSaved.add(dto.savedAmount());
                    totalTarget = totalTarget.add(dto.targetAmount());
                    totalRemaining = totalRemaining.add(dto.remainingAmount());
                }
            }
        }

        double overallProgressPct = computeProgressPct(totalSaved, totalTarget);

        return new SavingsDashboardResponse(
                totalSaved,
                totalTarget,
                totalRemaining,
                overallProgressPct,
                activeCount,
                completedCount,
                archivedCount,
                goalDtos
        );
    }

    @Transactional
    public SavingsGoalDto createGoal(Long userId, CreateSavingsGoalRequest request) {
        SavingsGoal goal = new SavingsGoal(
                userId,
                request.name().trim(),
                request.targetAmount(),
                request.deadline(),
                normalizeCategory(request.category()),
                trimToNull(request.description())
        );
        goal = goalRepository.save(goal);
        syncChangeRecorder.recordUpsert(userId, SyncModule.SAVINGS_GOAL, goal.getId(), goal.getVersion());
        return toDto(goal, List.of(), DateUtil.todayIst());
    }

    @Transactional
    public SavingsGoalDto updateGoal(Long userId, Long goalId, UpdateSavingsGoalRequest request) {
        SavingsGoal goal = findOwnedGoal(goalId, userId);

        goal.setName(request.name().trim());
        goal.setTargetAmount(request.targetAmount());
        goal.setDeadline(request.deadline());
        goal.setCategory(normalizeCategory(request.category()));
        goal.setDescription(trimToNull(request.description()));
        goal.setUpdatedAt(Instant.now());

        List<SavingsTransaction> txs = transactionRepository.findByGoalIdAndUserIdOrderByTransactionDateDescIdDesc(goalId, userId);
        syncNonArchivedStatus(goal, computeNetSaved(txs));
        goal.bumpVersion();
        goal = goalRepository.save(goal);
        syncChangeRecorder.recordUpsert(userId, SyncModule.SAVINGS_GOAL, goal.getId(), goal.getVersion());
        return toDto(goal, txs, DateUtil.todayIst());
    }

    @Transactional
    public SavingsGoalDto toggleArchive(Long userId, Long goalId) {
        SavingsGoal goal = findOwnedGoal(goalId, userId);
        List<SavingsTransaction> txs = transactionRepository.findByGoalIdAndUserIdOrderByTransactionDateDescIdDesc(goalId, userId);
        BigDecimal saved = computeNetSaved(txs);

        if (goal.getStatus() == SavingsGoalStatus.ARCHIVED) {
            goal.setStatus(saved.compareTo(goal.getTargetAmount()) >= 0
                    ? SavingsGoalStatus.COMPLETED
                    : SavingsGoalStatus.ACTIVE);
        } else {
            goal.setStatus(SavingsGoalStatus.ARCHIVED);
        }
        goal.setUpdatedAt(Instant.now());
        goal.bumpVersion();
        goal = goalRepository.save(goal);
        syncChangeRecorder.recordUpsert(userId, SyncModule.SAVINGS_GOAL, goal.getId(), goal.getVersion());
        return toDto(goal, txs, DateUtil.todayIst());
    }

    @Transactional
    public void deleteGoal(Long userId, Long goalId) {
        SavingsGoal goal = findOwnedGoal(goalId, userId);
        Long ver = goal.getVersion();
        transactionRepository.deleteByGoalIdAndUserId(goalId, userId);
        goalRepository.delete(goal);
        syncChangeRecorder.recordDelete(userId, SyncModule.SAVINGS_GOAL, goalId, ver);
    }

    @Transactional
    public SavingsGoalDto addContribution(Long userId, Long goalId, SavingsTransactionRequest request) {
        return recordTransaction(userId, goalId, SavingsTransactionType.CONTRIBUTION, request);
    }

    @Transactional
    public SavingsGoalDto withdraw(Long userId, Long goalId, SavingsTransactionRequest request) {
        return recordTransaction(userId, goalId, SavingsTransactionType.WITHDRAWAL, request);
    }

    @Transactional
    public SavingsGoalDto updateTransaction(Long userId, Long transactionId, SavingsTransactionRequest request) {
        SavingsTransaction tx = transactionRepository.findByIdAndUserId(transactionId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Savings transaction not found"));
        SavingsGoal goal = findOwnedGoal(tx.getGoalId(), userId);
        requireNotArchived(goal, "Unarchive the goal before editing its transactions");

        List<SavingsTransaction> existing = transactionRepository.findByGoalIdAndUserIdOrderByTransactionDateDescIdDesc(goal.getId(), userId);
        BigDecimal currentSaved = computeNetSaved(existing);
        BigDecimal oldSigned = tx.getType() == SavingsTransactionType.CONTRIBUTION
                ? tx.getAmount()
                : tx.getAmount().negate();
        BigDecimal newSigned = tx.getType() == SavingsTransactionType.CONTRIBUTION
                ? request.amount()
                : request.amount().negate();
        BigDecimal updatedBalance = currentSaved.subtract(oldSigned).add(newSigned);

        if (updatedBalance.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Updated amount would make saved balance negative (₹" + updatedBalance + ")");
        }

        tx.setAmount(request.amount());
        tx.setTransactionDate(request.transactionDate() != null ? request.transactionDate() : DateUtil.todayIst());
        tx.setPaymentMode(request.paymentMode());
        tx.setNote(trimToNull(request.note()));
        tx.bumpVersion();
        tx = transactionRepository.save(tx);
        syncChangeRecorder.recordUpsert(userId, SyncModule.SAVINGS_TRANSACTION, tx.getId(), tx.getVersion());

        List<SavingsTransaction> refreshed = transactionRepository.findByGoalIdAndUserIdOrderByTransactionDateDescIdDesc(goal.getId(), userId);
        syncNonArchivedStatus(goal, updatedBalance);
        goal.setUpdatedAt(Instant.now());
        goal.bumpVersion();
        goal = goalRepository.save(goal);
        syncChangeRecorder.recordUpsert(userId, SyncModule.SAVINGS_GOAL, goal.getId(), goal.getVersion());
        return toDto(goal, refreshed, DateUtil.todayIst());
    }

    @Transactional
    public SavingsGoalDto deleteTransaction(Long userId, Long transactionId) {
        SavingsTransaction tx = transactionRepository.findByIdAndUserId(transactionId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Savings transaction not found"));
        SavingsGoal goal = findOwnedGoal(tx.getGoalId(), userId);
        requireNotArchived(goal, "Unarchive the goal before deleting its transactions");

        List<SavingsTransaction> existing = transactionRepository.findByGoalIdAndUserIdOrderByTransactionDateDescIdDesc(goal.getId(), userId);
        BigDecimal currentSaved = computeNetSaved(existing);
        BigDecimal signed = tx.getType() == SavingsTransactionType.CONTRIBUTION
                ? tx.getAmount()
                : tx.getAmount().negate();
        BigDecimal resultingBalance = currentSaved.subtract(signed);

        if (resultingBalance.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Cannot delete this contribution because later withdrawals depend on its balance");
        }

        Long txVer = tx.getVersion();
        transactionRepository.delete(tx);
        syncChangeRecorder.recordDelete(userId, SyncModule.SAVINGS_TRANSACTION, transactionId, txVer);

        List<SavingsTransaction> refreshed = transactionRepository.findByGoalIdAndUserIdOrderByTransactionDateDescIdDesc(goal.getId(), userId);
        syncNonArchivedStatus(goal, resultingBalance);
        goal.setUpdatedAt(Instant.now());
        goal.bumpVersion();
        goal = goalRepository.save(goal);
        syncChangeRecorder.recordUpsert(userId, SyncModule.SAVINGS_GOAL, goal.getId(), goal.getVersion());
        return toDto(goal, refreshed, DateUtil.todayIst());
    }

    private SavingsGoalDto recordTransaction(
            Long userId,
            Long goalId,
            SavingsTransactionType type,
            SavingsTransactionRequest request
    ) {
        SavingsGoal goal = findOwnedGoal(goalId, userId);
        requireNotArchived(goal, "Unarchive the goal before recording savings activity");

        List<SavingsTransaction> existing = transactionRepository.findByGoalIdAndUserIdOrderByTransactionDateDescIdDesc(goalId, userId);
        BigDecimal currentSaved = computeNetSaved(existing);

        if (type == SavingsTransactionType.WITHDRAWAL && request.amount().compareTo(currentSaved) > 0) {
            throw new IllegalArgumentException("Withdrawal exceeds current saved balance of ₹" + currentSaved);
        }

        LocalDate txDate = request.transactionDate() != null ? request.transactionDate() : DateUtil.todayIst();
        SavingsTransaction tx = new SavingsTransaction(
                goalId,
                userId,
                type,
                request.amount(),
                txDate,
                request.paymentMode(),
                trimToNull(request.note())
        );
        tx = transactionRepository.save(tx);
        syncChangeRecorder.recordUpsert(userId, SyncModule.SAVINGS_TRANSACTION, tx.getId(), tx.getVersion());

        List<SavingsTransaction> refreshed = transactionRepository.findByGoalIdAndUserIdOrderByTransactionDateDescIdDesc(goalId, userId);
        BigDecimal newBalance = type == SavingsTransactionType.CONTRIBUTION
                ? currentSaved.add(request.amount())
                : currentSaved.subtract(request.amount());

        syncNonArchivedStatus(goal, newBalance);
        goal.setUpdatedAt(Instant.now());
        goal.bumpVersion();
        goal = goalRepository.save(goal);
        syncChangeRecorder.recordUpsert(userId, SyncModule.SAVINGS_GOAL, goal.getId(), goal.getVersion());
        return toDto(goal, refreshed, DateUtil.todayIst());
    }

    private SavingsGoal findOwnedGoal(Long goalId, Long userId) {
        return goalRepository.findByIdAndUserId(goalId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Savings goal not found"));
    }

    private void requireNotArchived(SavingsGoal goal, String message) {
        if (goal.getStatus() == SavingsGoalStatus.ARCHIVED) {
            throw new IllegalArgumentException(message);
        }
    }

    private void syncNonArchivedStatus(SavingsGoal goal, BigDecimal savedAmount) {
        if (goal.getStatus() == SavingsGoalStatus.ARCHIVED) {
            return;
        }
        goal.setStatus(savedAmount.compareTo(goal.getTargetAmount()) >= 0
                ? SavingsGoalStatus.COMPLETED
                : SavingsGoalStatus.ACTIVE);
    }

    private BigDecimal computeNetSaved(List<SavingsTransaction> transactions) {
        BigDecimal total = BigDecimal.ZERO;
        for (SavingsTransaction tx : transactions) {
            total = tx.getType() == SavingsTransactionType.CONTRIBUTION
                    ? total.add(tx.getAmount())
                    : total.subtract(tx.getAmount());
        }
        return total;
    }

    private SavingsGoalDto toDto(SavingsGoal goal, List<SavingsTransaction> transactions, LocalDate todayIst) {
        BigDecimal contributions = BigDecimal.ZERO;
        BigDecimal withdrawals = BigDecimal.ZERO;
        for (SavingsTransaction tx : transactions) {
            if (tx.getType() == SavingsTransactionType.CONTRIBUTION) {
                contributions = contributions.add(tx.getAmount());
            } else {
                withdrawals = withdrawals.add(tx.getAmount());
            }
        }
        BigDecimal saved = contributions.subtract(withdrawals).max(BigDecimal.ZERO);
        BigDecimal remaining = goal.getTargetAmount().subtract(saved).max(BigDecimal.ZERO);
        double progressPct = computeProgressPct(saved, goal.getTargetAmount());

        SavingsGoalStatus effectiveStatus = goal.getStatus();
        if (effectiveStatus != SavingsGoalStatus.ARCHIVED) {
            effectiveStatus = saved.compareTo(goal.getTargetAmount()) >= 0
                    ? SavingsGoalStatus.COMPLETED
                    : SavingsGoalStatus.ACTIVE;
        }

        Long daysRemaining = null;
        boolean overdue = false;
        BigDecimal suggestedMonthlySaving = null;
        if (goal.getDeadline() != null) {
            daysRemaining = ChronoUnit.DAYS.between(todayIst, goal.getDeadline());
            overdue = effectiveStatus == SavingsGoalStatus.ACTIVE && remaining.compareTo(BigDecimal.ZERO) > 0 && daysRemaining < 0;
            if (effectiveStatus == SavingsGoalStatus.ACTIVE && remaining.compareTo(BigDecimal.ZERO) > 0 && daysRemaining >= 0) {
                long months = Math.max(1L, (daysRemaining + 29) / 30);
                suggestedMonthlySaving = remaining.divide(BigDecimal.valueOf(months), 2, RoundingMode.HALF_UP);
            }
        }

        List<SavingsTransactionDto> txDtos = transactions.stream()
                .map(tx -> new SavingsTransactionDto(
                        tx.getId(),
                        tx.getGoalId(),
                        tx.getType(),
                        tx.getAmount(),
                        tx.getTransactionDate(),
                        tx.getPaymentMode(),
                        tx.getNote(),
                        tx.getCreatedAt()
                ))
                .toList();

        return new SavingsGoalDto(
                goal.getId(),
                goal.getName(),
                goal.getTargetAmount(),
                saved,
                remaining,
                progressPct,
                goal.getDeadline(),
                daysRemaining,
                overdue,
                suggestedMonthlySaving,
                goal.getCategory(),
                goal.getDescription(),
                effectiveStatus,
                contributions,
                withdrawals,
                goal.getCreatedAt(),
                goal.getUpdatedAt(),
                txDtos
        );
    }

    private double computeProgressPct(BigDecimal saved, BigDecimal target) {
        if (target == null || target.compareTo(BigDecimal.ZERO) <= 0) {
            return 0.0;
        }
        double pct = saved.divide(target, 4, RoundingMode.HALF_UP)
                .multiply(BigDecimal.valueOf(100))
                .doubleValue();
        return Math.min(100.0, Math.round(pct * 10.0) / 10.0);
    }

    private String normalizeCategory(String category) {
        return category.trim().toUpperCase(Locale.ROOT);
    }

    private String trimToNull(String value) {
        if (value == null) return null;
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
}
