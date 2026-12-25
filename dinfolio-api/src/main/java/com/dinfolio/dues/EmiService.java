package com.dinfolio.dues;

import com.dinfolio.common.DateUtil;
import com.dinfolio.dues.dto.*;
import com.dinfolio.sync.SyncChangeRecorder;
import com.dinfolio.sync.SyncModule;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class EmiService {

    private final EmiPlanRepository emiPlanRepository;
    private final EmiPaymentRepository emiPaymentRepository;
    private final SyncChangeRecorder syncChangeRecorder;

    public EmiService(
            EmiPlanRepository emiPlanRepository,
            EmiPaymentRepository emiPaymentRepository,
            SyncChangeRecorder syncChangeRecorder
    ) {
        this.emiPlanRepository = emiPlanRepository;
        this.emiPaymentRepository = emiPaymentRepository;
        this.syncChangeRecorder = syncChangeRecorder;
    }

    @Transactional(readOnly = true)
    public EmiDashboardResponse getDashboard(Long userId) {
        LocalDate todayIst = DateUtil.todayIst();
        YearMonth currentYm = YearMonth.from(todayIst);

        List<EmiPlan> plans = emiPlanRepository.findByUserIdOrderByStartMonthDescIdDesc(userId);
        List<EmiPayment> allPayments = emiPaymentRepository.findByUserId(userId);

        Map<Long, Map<String, EmiPayment>> paymentMap = new HashMap<>();
        for (EmiPayment p : allPayments) {
            paymentMap.computeIfAbsent(p.getEmiId(), k -> new HashMap<>()).put(p.getPaidMonth(), p);
        }

        BigDecimal monthlyEmiTotal = BigDecimal.ZERO;
        BigDecimal totalRemainingBalance = BigDecimal.ZERO;
        BigDecimal overdueEmiAmount = BigDecimal.ZERO;
        int activeEmiCount = 0;
        int overdueEmiCount = 0;

        List<EmiPlanDto> dtos = new ArrayList<>();
        for (EmiPlan plan : plans) {
            Map<String, EmiPayment> planPayments = paymentMap.getOrDefault(plan.getId(), Map.of());
            EmiPlanDto dto = toDto(plan, planPayments, todayIst, currentYm);
            dtos.add(dto);

            if (!"COMPLETED".equals(dto.currentStatus())) {
                activeEmiCount++;
                totalRemainingBalance = totalRemainingBalance.add(dto.totalRemainingAmount());
                if (dto.overdueMonthsCount() > 0) {
                    overdueEmiCount++;
                    overdueEmiAmount = overdueEmiAmount.add(
                            plan.getMonthlyAmount().multiply(BigDecimal.valueOf(dto.overdueMonthsCount()))
                    );
                }
                if (!YearMonth.parse(plan.getStartMonth()).isAfter(currentYm)
                        && !YearMonth.parse(dto.endMonth()).isBefore(currentYm)) {
                    monthlyEmiTotal = monthlyEmiTotal.add(plan.getMonthlyAmount());
                }
            }
        }

        return new EmiDashboardResponse(monthlyEmiTotal, totalRemainingBalance, activeEmiCount, overdueEmiCount, overdueEmiAmount, dtos);
    }

    @Transactional
    public EmiPlanDto createEmi(Long userId, CreateEmiRequest request) {
        YearMonth startYm = DateUtil.parseYearMonth(request.startMonth());
        int dueDay = request.dueDay() != null ? request.dueDay() : 5;

        EmiPlan plan = new EmiPlan(
                userId,
                request.title().trim(),
                request.monthlyAmount(),
                startYm.toString(),
                request.totalMonths(),
                dueDay,
                request.paymentMode(),
                request.description() != null ? request.description().trim() : null
        );
        plan = emiPlanRepository.save(plan);
        syncChangeRecorder.recordUpsert(userId, SyncModule.EMI_PLAN, plan.getId(), plan.getVersion());
        LocalDate todayIst = DateUtil.todayIst();
        return toDto(plan, Map.of(), todayIst, YearMonth.from(todayIst));
    }

    @Transactional
    public EmiPlanDto updateEmi(Long userId, Long id, CreateEmiRequest request) {
        EmiPlan plan = emiPlanRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new IllegalArgumentException("EMI plan not found"));

        YearMonth startYm = DateUtil.parseYearMonth(request.startMonth());
        int dueDay = request.dueDay() != null ? request.dueDay() : 5;

        plan.setTitle(request.title().trim());
        plan.setMonthlyAmount(request.monthlyAmount());
        plan.setStartMonth(startYm.toString());
        plan.setTotalMonths(request.totalMonths());
        plan.setDueDay(dueDay);
        plan.setPaymentMode(request.paymentMode());
        plan.setDescription(request.description() != null ? request.description().trim() : null);
        plan.bumpVersion();

        plan = emiPlanRepository.save(plan);
        syncChangeRecorder.recordUpsert(userId, SyncModule.EMI_PLAN, plan.getId(), plan.getVersion());
        Map<String, EmiPayment> payments = emiPaymentRepository.findByEmiIdAndUserId(id, userId)
                .stream()
                .collect(Collectors.toMap(EmiPayment::getPaidMonth, Function.identity()));
        LocalDate todayIst = DateUtil.todayIst();
        return toDto(plan, payments, todayIst, YearMonth.from(todayIst));
    }

    @Transactional
    public void deleteEmi(Long userId, Long id) {
        EmiPlan plan = emiPlanRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new IllegalArgumentException("EMI plan not found"));
        Long ver = plan.getVersion();
        emiPaymentRepository.deleteByEmiIdAndUserId(id, userId);
        emiPlanRepository.delete(plan);
        syncChangeRecorder.recordDelete(userId, SyncModule.EMI_PLAN, id, ver);
    }

    @Transactional
    public EmiPlanDto markMonthPaid(Long userId, Long id, String month) {
        EmiPlan plan = emiPlanRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new IllegalArgumentException("EMI plan not found"));

        YearMonth targetYm = DateUtil.parseYearMonth(month);
        YearMonth startYm = YearMonth.parse(plan.getStartMonth());
        YearMonth endYm = startYm.plusMonths(plan.getTotalMonths() - 1L);

        if (targetYm.isBefore(startYm) || targetYm.isAfter(endYm)) {
            throw new IllegalArgumentException("Month " + targetYm + " is outside this EMI schedule (" + startYm + " to " + endYm + ")");
        }

        Optional<EmiPayment> existing = emiPaymentRepository.findByEmiIdAndUserIdAndPaidMonth(id, userId, targetYm.toString());
        if (existing.isEmpty()) {
            EmiPayment payment = new EmiPayment(
                    id,
                    userId,
                    targetYm.toString(),
                    DateUtil.todayIst(),
                    plan.getMonthlyAmount()
            );
            payment = emiPaymentRepository.save(payment);
            syncChangeRecorder.recordUpsert(userId, SyncModule.EMI_PAYMENT, payment.getId(), payment.getVersion());
        }

        Map<String, EmiPayment> payments = emiPaymentRepository.findByEmiIdAndUserId(id, userId)
                .stream()
                .collect(Collectors.toMap(EmiPayment::getPaidMonth, Function.identity()));
        LocalDate todayIst = DateUtil.todayIst();
        return toDto(plan, payments, todayIst, YearMonth.from(todayIst));
    }

    @Transactional
    public EmiPlanDto unmarkMonthPaid(Long userId, Long id, String month) {
        EmiPlan plan = emiPlanRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new IllegalArgumentException("EMI plan not found"));

        YearMonth targetYm = DateUtil.parseYearMonth(month);
        emiPaymentRepository.findByEmiIdAndUserIdAndPaidMonth(id, userId, targetYm.toString())
                .ifPresent(p -> {
                    Long payId = p.getId();
                    Long payVer = p.getVersion();
                    emiPaymentRepository.delete(p);
                    syncChangeRecorder.recordDelete(userId, SyncModule.EMI_PAYMENT, payId, payVer);
                });

        Map<String, EmiPayment> payments = emiPaymentRepository.findByEmiIdAndUserId(id, userId)
                .stream()
                .collect(Collectors.toMap(EmiPayment::getPaidMonth, Function.identity()));
        LocalDate todayIst = DateUtil.todayIst();
        return toDto(plan, payments, todayIst, YearMonth.from(todayIst));
    }

    private EmiPlanDto toDto(
            EmiPlan plan,
            Map<String, EmiPayment> payments,
            LocalDate todayIst,
            YearMonth currentYm
    ) {
        YearMonth startYm = YearMonth.parse(plan.getStartMonth());
        YearMonth endYm = startYm.plusMonths(plan.getTotalMonths() - 1L);

        List<EmiMonthDto> months = new ArrayList<>();
        int paidCount = 0;
        int overdueCount = 0;
        BigDecimal totalPaid = BigDecimal.ZERO;

        for (int i = 0; i < plan.getTotalMonths(); i++) {
            YearMonth m = startYm.plusMonths(i);
            String mStr = m.toString();
            EmiPayment pay = payments.get(mStr);

            String status;
            LocalDate paidDate = null;
            BigDecimal amt = plan.getMonthlyAmount();

            if (pay != null) {
                status = "SETTLED";
                paidDate = pay.getPaidDate();
                amt = pay.getAmount();
                paidCount++;
                totalPaid = totalPaid.add(amt);
            } else if (m.isBefore(currentYm)) {
                status = "OVERDUE";
                overdueCount++;
            } else if (m.equals(currentYm)) {
                if (todayIst.getDayOfMonth() > plan.getDueDay()) {
                    status = "OVERDUE";
                    overdueCount++;
                } else {
                    status = "PENDING";
                }
            } else {
                status = "UPCOMING";
            }

            months.add(new EmiMonthDto(mStr, status, paidDate, amt));
        }

        BigDecimal totalAmount = plan.getMonthlyAmount().multiply(BigDecimal.valueOf(plan.getTotalMonths()));
        BigDecimal totalRemaining = totalAmount.subtract(totalPaid).max(BigDecimal.ZERO);

        double progressPct = 0.0;
        if (plan.getTotalMonths() > 0) {
            progressPct = Math.round(((double) paidCount / plan.getTotalMonths()) * 1000.0) / 10.0;
        }

        String currentStatus;
        if (paidCount >= plan.getTotalMonths()) {
            currentStatus = "COMPLETED";
        } else if (overdueCount > 0) {
            currentStatus = "OVERDUE";
        } else if (payments.containsKey(currentYm.toString())) {
            currentStatus = "SETTLED";
        } else if (startYm.isAfter(currentYm)) {
            currentStatus = "UPCOMING";
        } else {
            currentStatus = "PENDING";
        }

        return new EmiPlanDto(
                plan.getId(),
                plan.getTitle(),
                plan.getMonthlyAmount(),
                plan.getStartMonth(),
                endYm.toString(),
                plan.getTotalMonths(),
                paidCount,
                overdueCount,
                plan.getDueDay(),
                plan.getPaymentMode(),
                plan.getDescription(),
                totalAmount,
                totalPaid,
                totalRemaining,
                progressPct,
                currentStatus,
                months
        );
    }
}
