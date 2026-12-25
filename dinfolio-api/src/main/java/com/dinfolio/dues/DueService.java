package com.dinfolio.dues;

import com.dinfolio.common.DateUtil;
import com.dinfolio.dues.dto.*;
import com.dinfolio.expense.PaymentMode;
import com.dinfolio.sync.SyncChangeRecorder;
import com.dinfolio.sync.SyncModule;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Service
public class DueService {

    private final DueEntryRepository dueEntryRepository;
    private final DueRepaymentRepository repaymentRepository;
    private final SyncChangeRecorder syncChangeRecorder;

    public DueService(
            DueEntryRepository dueEntryRepository,
            DueRepaymentRepository repaymentRepository,
            SyncChangeRecorder syncChangeRecorder
    ) {
        this.dueEntryRepository = dueEntryRepository;
        this.repaymentRepository = repaymentRepository;
        this.syncChangeRecorder = syncChangeRecorder;
    }

    @Transactional(readOnly = true)
    public DuesDashboardResponse getDuesDashboard(Long userId) {
        LocalDate todayIst = DateUtil.todayIst();
        List<DueEntry> entries = dueEntryRepository.findByUserIdOrderByTransactionDateDescIdDesc(userId);
        List<DueRepayment> allRepayments = repaymentRepository.findByUserIdOrderByRepaymentDateDescIdDesc(userId);

        Map<Long, List<DueRepayment>> repaymentMap = allRepayments.stream()
                .collect(Collectors.groupingBy(DueRepayment::getDueId));

        BigDecimal toPayTotal = BigDecimal.ZERO;
        BigDecimal toReceiveTotal = BigDecimal.ZERO;
        int pendingCount = 0;
        int overdueCount = 0;

        List<DueEntryDto> dtoList = new ArrayList<>();
        for (DueEntry entry : entries) {
            List<DueRepayment> reps = repaymentMap.getOrDefault(entry.getId(), List.of());
            DueEntryDto dto = toDto(entry, reps, todayIst);
            dtoList.add(dto);

            if (dto.status() != DueStatus.SETTLED) {
                pendingCount++;
                if (dto.status() == DueStatus.OVERDUE) {
                    overdueCount++;
                }
                if (dto.type() == DueType.TO_PAY) {
                    toPayTotal = toPayTotal.add(dto.remainingBalance());
                } else {
                    toReceiveTotal = toReceiveTotal.add(dto.remainingBalance());
                }
            }
        }

        BigDecimal netBalance = toReceiveTotal.subtract(toPayTotal);
        return new DuesDashboardResponse(toPayTotal, toReceiveTotal, netBalance, pendingCount, overdueCount, dtoList);
    }

    @Transactional
    public DueEntryDto createDue(Long userId, CreateDueRequest request) {
        DueEntry entry = new DueEntry(
                userId,
                request.type(),
                request.personName().trim(),
                request.amount(),
                request.transactionDate(),
                request.dueDate(),
                request.paymentMode(),
                request.description() != null ? request.description().trim() : null
        );
        entry = dueEntryRepository.save(entry);
        syncChangeRecorder.recordUpsert(userId, SyncModule.DUE_ENTRY, entry.getId(), entry.getVersion());
        return toDto(entry, List.of(), DateUtil.todayIst());
    }

    @Transactional
    public DueEntryDto updateDue(Long userId, Long id, UpdateDueRequest request) {
        DueEntry entry = dueEntryRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new IllegalArgumentException("Due entry not found"));

        List<DueRepayment> reps = repaymentRepository.findByDueIdAndUserIdOrderByRepaymentDateDescIdDesc(id, userId);
        BigDecimal paid = sumRepayments(reps);
        if (request.amount().compareTo(paid) < 0) {
            throw new IllegalArgumentException("Total amount cannot be less than already repaid amount (₹" + paid + ")");
        }

        entry.setType(request.type());
        entry.setPersonName(request.personName().trim());
        entry.setAmount(request.amount());
        entry.setTransactionDate(request.transactionDate());
        entry.setDueDate(request.dueDate());
        entry.setPaymentMode(request.paymentMode());
        entry.setDescription(request.description() != null ? request.description().trim() : null);

        entry.bumpVersion();
        entry = dueEntryRepository.save(entry);
        syncChangeRecorder.recordUpsert(userId, SyncModule.DUE_ENTRY, entry.getId(), entry.getVersion());
        return toDto(entry, reps, DateUtil.todayIst());
    }

    @Transactional
    public void deleteDue(Long userId, Long id) {
        DueEntry entry = dueEntryRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new IllegalArgumentException("Due entry not found"));
        Long ver = entry.getVersion();
        repaymentRepository.deleteByDueIdAndUserId(id, userId);
        dueEntryRepository.delete(entry);
        syncChangeRecorder.recordDelete(userId, SyncModule.DUE_ENTRY, id, ver);
    }

    @Transactional
    public DueEntryDto addRepayment(Long userId, Long dueId, RepaymentRequest request) {
        DueEntry entry = dueEntryRepository.findByIdAndUserId(dueId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Due entry not found"));

        List<DueRepayment> reps = repaymentRepository.findByDueIdAndUserIdOrderByRepaymentDateDescIdDesc(dueId, userId);
        BigDecimal paid = sumRepayments(reps);
        BigDecimal remaining = entry.getAmount().subtract(paid);

        if (request.amount().compareTo(remaining) > 0) {
            throw new IllegalArgumentException("Repayment exceeds remaining balance of ₹" + remaining);
        }

        LocalDate repDate = request.repaymentDate() != null ? request.repaymentDate() : DateUtil.todayIst();
        DueRepayment repayment = new DueRepayment(
                dueId,
                userId,
                request.amount(),
                repDate,
                request.paymentMode(),
                request.note() != null ? request.note().trim() : null
        );
        repayment = repaymentRepository.save(repayment);
        syncChangeRecorder.recordUpsert(userId, SyncModule.DUE_REPAYMENT, repayment.getId(), repayment.getVersion());

        List<DueRepayment> updatedReps = repaymentRepository.findByDueIdAndUserIdOrderByRepaymentDateDescIdDesc(dueId, userId);
        return toDto(entry, updatedReps, DateUtil.todayIst());
    }

    @Transactional
    public DueEntryDto addAmount(Long userId, Long dueId, RepaymentRequest request) {
        DueEntry entry = dueEntryRepository.findByIdAndUserId(dueId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Due entry not found"));

        entry.setAmount(entry.getAmount().add(request.amount()));
        entry.bumpVersion();
        entry = dueEntryRepository.save(entry);
        syncChangeRecorder.recordUpsert(userId, SyncModule.DUE_ENTRY, entry.getId(), entry.getVersion());

        LocalDate addDate = request.repaymentDate() != null ? request.repaymentDate() : DateUtil.todayIst();
        DueRepayment addition = new DueRepayment(
                dueId,
                userId,
                request.amount(),
                addDate,
                request.paymentMode(),
                request.note() != null ? request.note().trim() : null
        );
        addition.setRecordType("ADDITION");
        addition = repaymentRepository.save(addition);
        syncChangeRecorder.recordUpsert(userId, SyncModule.DUE_REPAYMENT, addition.getId(), addition.getVersion());

        List<DueRepayment> updatedReps = repaymentRepository.findByDueIdAndUserIdOrderByRepaymentDateDescIdDesc(dueId, userId);
        return toDto(entry, updatedReps, DateUtil.todayIst());
    }

    @Transactional
    public DueEntryDto settleFull(Long userId, Long dueId, PaymentMode paymentMode) {
        DueEntry entry = dueEntryRepository.findByIdAndUserId(dueId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Due entry not found"));

        List<DueRepayment> reps = repaymentRepository.findByDueIdAndUserIdOrderByRepaymentDateDescIdDesc(dueId, userId);
        BigDecimal paid = sumRepayments(reps);
        BigDecimal remaining = entry.getAmount().subtract(paid);

        if (remaining.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("This due entry is already settled");
        }

        DueRepayment repayment = new DueRepayment(
                dueId,
                userId,
                remaining,
                DateUtil.todayIst(),
                paymentMode != null ? paymentMode : entry.getPaymentMode(),
                "Full settlement"
        );
        repayment = repaymentRepository.save(repayment);
        syncChangeRecorder.recordUpsert(userId, SyncModule.DUE_REPAYMENT, repayment.getId(), repayment.getVersion());

        List<DueRepayment> updatedReps = repaymentRepository.findByDueIdAndUserIdOrderByRepaymentDateDescIdDesc(dueId, userId);
        return toDto(entry, updatedReps, DateUtil.todayIst());
    }

    @Transactional
    public DueEntryDto updateRepayment(Long userId, Long repaymentId, RepaymentRequest request) {
        DueRepayment repayment = repaymentRepository.findByIdAndUserId(repaymentId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Repayment record not found"));

        DueEntry entry = dueEntryRepository.findByIdAndUserId(repayment.getDueId(), userId)
                .orElseThrow(() -> new IllegalArgumentException("Due entry not found"));

        List<DueRepayment> reps = repaymentRepository.findByDueIdAndUserIdOrderByRepaymentDateDescIdDesc(entry.getId(), userId);

        if ("ADDITION".equals(repayment.getRecordType())) {
            BigDecimal newTotal = entry.getAmount().subtract(repayment.getAmount()).add(request.amount());
            BigDecimal totalPaid = sumRepayments(reps);
            if (newTotal.compareTo(totalPaid) < 0 || newTotal.compareTo(BigDecimal.ZERO) <= 0) {
                throw new IllegalArgumentException("Total due amount cannot be less than already repaid amount (₹" + totalPaid + ")");
            }
            entry.setAmount(newTotal);
            entry.bumpVersion();
            entry = dueEntryRepository.save(entry);
            syncChangeRecorder.recordUpsert(userId, SyncModule.DUE_ENTRY, entry.getId(), entry.getVersion());
        } else {
            BigDecimal otherPaid = reps.stream()
                    .filter(r -> !r.getId().equals(repaymentId) && !"ADDITION".equals(r.getRecordType()))
                    .map(DueRepayment::getAmount)
                    .reduce(BigDecimal.ZERO, BigDecimal::add);

            BigDecimal maxAllowed = entry.getAmount().subtract(otherPaid);
            if (request.amount().compareTo(maxAllowed) > 0) {
                throw new IllegalArgumentException("Repayment exceeds remaining allowed balance of ₹" + maxAllowed);
            }
        }

        repayment.setAmount(request.amount());
        repayment.setRepaymentDate(request.repaymentDate() != null ? request.repaymentDate() : repayment.getRepaymentDate());
        repayment.setPaymentMode(request.paymentMode());
        repayment.setNote(request.note() != null ? request.note().trim() : null);
        repayment.bumpVersion();
        repayment = repaymentRepository.save(repayment);
        syncChangeRecorder.recordUpsert(userId, SyncModule.DUE_REPAYMENT, repayment.getId(), repayment.getVersion());

        List<DueRepayment> updatedReps = repaymentRepository.findByDueIdAndUserIdOrderByRepaymentDateDescIdDesc(entry.getId(), userId);
        return toDto(entry, updatedReps, DateUtil.todayIst());
    }

    @Transactional
    public DueEntryDto deleteRepayment(Long userId, Long repaymentId) {
        DueRepayment repayment = repaymentRepository.findByIdAndUserId(repaymentId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Repayment record not found"));

        Long dueId = repayment.getDueId();
        DueEntry entry = dueEntryRepository.findByIdAndUserId(dueId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Due entry not found"));

        if ("ADDITION".equals(repayment.getRecordType())) {
            List<DueRepayment> reps = repaymentRepository.findByDueIdAndUserIdOrderByRepaymentDateDescIdDesc(dueId, userId);
            BigDecimal totalPaid = sumRepayments(reps);
            BigDecimal newTotal = entry.getAmount().subtract(repayment.getAmount());
            if (newTotal.compareTo(totalPaid) < 0 || newTotal.compareTo(BigDecimal.ZERO) <= 0) {
                throw new IllegalArgumentException("Cannot remove this addition because total due cannot be less than repaid amount (₹" + totalPaid + ")");
            }
            entry.setAmount(newTotal);
            entry.bumpVersion();
            entry = dueEntryRepository.save(entry);
            syncChangeRecorder.recordUpsert(userId, SyncModule.DUE_ENTRY, entry.getId(), entry.getVersion());
        }

        Long repVer = repayment.getVersion();
        repaymentRepository.delete(repayment);
        syncChangeRecorder.recordDelete(userId, SyncModule.DUE_REPAYMENT, repaymentId, repVer);

        List<DueRepayment> updatedReps = repaymentRepository.findByDueIdAndUserIdOrderByRepaymentDateDescIdDesc(dueId, userId);
        return toDto(entry, updatedReps, DateUtil.todayIst());
    }

    private BigDecimal sumRepayments(List<DueRepayment> reps) {
        return reps.stream()
                .filter(r -> !"ADDITION".equals(r.getRecordType()))
                .map(DueRepayment::getAmount)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    private DueEntryDto toDto(DueEntry entry, List<DueRepayment> reps, LocalDate todayIst) {
        BigDecimal paid = sumRepayments(reps);
        BigDecimal remaining = entry.getAmount().subtract(paid).max(BigDecimal.ZERO);

        double progressPct = 0.0;
        if (entry.getAmount().compareTo(BigDecimal.ZERO) > 0) {
            progressPct = Math.min(100.0, paid.divide(entry.getAmount(), 4, RoundingMode.HALF_UP)
                    .multiply(BigDecimal.valueOf(100))
                    .doubleValue());
        }

        DueStatus status;
        if (remaining.compareTo(BigDecimal.ZERO) <= 0) {
            status = DueStatus.SETTLED;
        } else if (entry.getDueDate() != null && entry.getDueDate().isBefore(todayIst)) {
            status = DueStatus.OVERDUE;
        } else if (paid.compareTo(BigDecimal.ZERO) > 0) {
            status = DueStatus.PARTIALLY_PAID;
        } else {
            status = DueStatus.PENDING;
        }

        List<DueRepaymentDto> repDtos = reps.stream()
                .map(r -> new DueRepaymentDto(
                        r.getId(),
                        r.getDueId(),
                        r.getAmount(),
                        r.getRepaymentDate(),
                        r.getPaymentMode(),
                        r.getNote(),
                        r.getRecordType(),
                        r.getCreatedAt()
                ))
                .toList();

        return new DueEntryDto(
                entry.getId(),
                entry.getType(),
                entry.getPersonName(),
                entry.getAmount(),
                paid,
                remaining,
                Math.round(progressPct * 10.0) / 10.0,
                status,
                entry.getTransactionDate(),
                entry.getDueDate(),
                entry.getPaymentMode(),
                entry.getDescription(),
                entry.getCreatedAt(),
                repDtos
        );
    }
}
