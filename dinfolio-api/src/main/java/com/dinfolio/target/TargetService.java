package com.dinfolio.target;

import com.dinfolio.common.DateUtil;
import com.dinfolio.sync.SyncChangeRecorder;
import com.dinfolio.sync.SyncModule;
import com.dinfolio.target.dto.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;
import java.util.stream.Collectors;

@Service
public class TargetService {

    private final DailyTargetRepository targetRepository;
    private final TargetCompletionRepository completionRepository;
    private final SyncChangeRecorder syncChangeRecorder;

    public TargetService(
            DailyTargetRepository targetRepository,
            TargetCompletionRepository completionRepository,
            SyncChangeRecorder syncChangeRecorder
    ) {
        this.targetRepository = targetRepository;
        this.completionRepository = completionRepository;
        this.syncChangeRecorder = syncChangeRecorder;
    }

    @Transactional
    public DailyTargetDto createTarget(Long userId, CreateTargetRequest request) {
        int sortOrder = request.sortOrder() != null ? request.sortOrder() : 0;
        TargetFrequency freq = request.frequency() != null ? request.frequency() : TargetFrequency.DAILY;
        String days = (request.daysOfWeek() != null && !request.daysOfWeek().isBlank())
                ? request.daysOfWeek().trim().toUpperCase()
                : (freq == TargetFrequency.SPECIFIC_DAYS ? "MON,TUE,WED,THU,FRI" : "MON,TUE,WED,THU,FRI,SAT,SUN");
        LocalDate targetDate = request.targetDate() != null ? request.targetDate() : DateUtil.todayIst();

        DailyTarget target = new DailyTarget(
                userId,
                request.title().trim(),
                request.category() != null ? request.category().trim() : null,
                sortOrder,
                freq,
                days,
                targetDate
        );
        target = targetRepository.save(target);
        syncChangeRecorder.recordUpsert(userId, SyncModule.DAILY_TARGET, target.getId(), target.getVersion());
        return toDto(target);
    }

    @Transactional
    public DailyTargetDto updateTarget(Long userId, Long targetId, UpdateTargetRequest request) {
        DailyTarget target = targetRepository.findByIdAndUserId(targetId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Target not found or access denied"));

        target.setTitle(request.title().trim());
        if (request.category() != null) {
            target.setCategory(request.category().trim());
        }
        if (request.frequency() != null) {
            target.setFrequency(request.frequency());
        }
        if (request.daysOfWeek() != null && !request.daysOfWeek().isBlank()) {
            target.setDaysOfWeek(request.daysOfWeek().trim().toUpperCase());
        }
        if (request.targetDate() != null) {
            target.setTargetDate(request.targetDate());
        }
        if (request.sortOrder() != null) {
            target.setSortOrder(request.sortOrder());
        }
        if (request.isActive() != null) {
            target.setActive(request.isActive());
        }

        target.bumpVersion();
        target = targetRepository.save(target);
        syncChangeRecorder.recordUpsert(userId, SyncModule.DAILY_TARGET, target.getId(), target.getVersion());
        return toDto(target);
    }

    @Transactional
    public DailyTargetDto toggleArchiveTarget(Long userId, Long targetId) {
        DailyTarget target = targetRepository.findByIdAndUserId(targetId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Target not found or access denied"));
        target.setActive(!target.isActive());
        target.bumpVersion();
        target = targetRepository.save(target);
        syncChangeRecorder.recordUpsert(userId, SyncModule.DAILY_TARGET, target.getId(), target.getVersion());
        return toDto(target);
    }

    @Transactional
    public void deleteTarget(Long userId, Long targetId) {
        DailyTarget target = targetRepository.findByIdAndUserId(targetId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Target not found or access denied"));
        Long ver = target.getVersion();
        completionRepository.deleteByTargetId(targetId);
        targetRepository.delete(target);
        syncChangeRecorder.recordDelete(userId, SyncModule.DAILY_TARGET, targetId, ver);
    }

    @Transactional(readOnly = true)
    public List<DailyTargetDto> getAllTargets(Long userId, boolean includeArchived) {
        List<DailyTarget> targets = includeArchived
                ? targetRepository.findByUserIdOrderByIsActiveDescSortOrderAscIdAsc(userId)
                : targetRepository.findByUserIdAndIsActiveTrueOrderBySortOrderAscIdAsc(userId);

        return targets.stream().map(this::toDto).toList();
    }

    @Transactional
    public TodayTargetItemDto toggleCompletion(Long userId, Long targetId, LocalDate date) {
        LocalDate targetDate = date != null ? date : DateUtil.todayIst();

        DailyTarget target = targetRepository.findByIdAndUserId(targetId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Target not found or access denied"));

        Optional<TargetCompletion> existingOpt = completionRepository.findByTargetIdAndCompletedDate(targetId, targetDate);

        boolean newCompletedState;
        TargetCompletion savedCompletion;
        if (existingOpt.isPresent()) {
            TargetCompletion completion = existingOpt.get();
            newCompletedState = !completion.isCompleted();
            completion.setCompleted(newCompletedState);
            completion.bumpVersion();
            savedCompletion = completionRepository.save(completion);
        } else {
            newCompletedState = true;
            TargetCompletion completion = new TargetCompletion(targetId, userId, targetDate, true);
            savedCompletion = completionRepository.save(completion);
        }
        syncChangeRecorder.recordUpsert(userId, SyncModule.TARGET_COMPLETION, savedCompletion.getId(), savedCompletion.getVersion());

        return new TodayTargetItemDto(
                target.getId(),
                target.getTitle(),
                target.getCategory(),
                newCompletedState,
                target.getSortOrder(),
                target.getFrequency(),
                target.getDaysOfWeek()
        );
    }

    @Transactional(readOnly = true)
    public TodayTargetsResponse getTodayTargets(Long userId, LocalDate date) {
        LocalDate queryDate = date != null ? date : DateUtil.todayIst();

        List<DailyTarget> activeTargets = targetRepository.findByUserIdAndIsActiveTrueOrderBySortOrderAscIdAsc(userId);
        
        // Filter targets scheduled for the query date
        List<DailyTarget> scheduledTargets = activeTargets.stream()
                .filter(t -> t.isScheduledFor(queryDate))
                .toList();
        int totalCount = scheduledTargets.size();

        List<TargetCompletion> completions = completionRepository.findByUserIdAndCompletedDate(userId, queryDate);
        Set<Long> completedTargetIds = completions.stream()
                .filter(TargetCompletion::isCompleted)
                .map(TargetCompletion::getTargetId)
                .collect(Collectors.toSet());

        List<TodayTargetItemDto> items = scheduledTargets.stream()
                .map(t -> new TodayTargetItemDto(
                        t.getId(),
                        t.getTitle(),
                        t.getCategory(),
                        completedTargetIds.contains(t.getId()),
                        t.getSortOrder(),
                        t.getFrequency(),
                        t.getDaysOfWeek()
                ))
                .toList();

        int completedCount = (int) items.stream().filter(TodayTargetItemDto::completed).count();
        double scorePct = totalCount > 0 ? ((double) completedCount / totalCount) * 100.0 : 0.0;

        int[] streaks = calculateStreaks(userId, activeTargets);

        return new TodayTargetsResponse(
                queryDate,
                completedCount,
                totalCount,
                Math.round(scorePct * 10.0) / 10.0,
                streaks[0], // current streak
                streaks[1], // best streak
                items
        );
    }

    private int[] calculateStreaks(Long userId, List<DailyTarget> activeTargets) {
        if (activeTargets.isEmpty()) {
            return new int[]{0, 0};
        }

        LocalDate today = DateUtil.todayIst();
        LocalDate startDate = today.minusDays(90);

        List<Object[]> rawCompletions = completionRepository.countCompletedTargetsByDateSince(userId, startDate);
        Map<LocalDate, Long> completionMap = new HashMap<>();
        for (Object[] row : rawCompletions) {
            LocalDate d = (LocalDate) row[0];
            Long cnt = ((Number) row[1]).longValue();
            completionMap.put(d, cnt);
        }

        // Current streak
        int currentStreak = 0;
        LocalDate cursor = today;

        long reqToday = activeTargets.stream().filter(t -> t.isScheduledFor(today)).count();
        if (reqToday > 0 && completionMap.getOrDefault(today, 0L) >= reqToday) {
            currentStreak++;
            cursor = cursor.minusDays(1);
        } else {
            // Today not yet finished or no targets scheduled today; check starting from yesterday
            cursor = cursor.minusDays(1);
        }

        while (!cursor.isBefore(startDate)) {
            LocalDate dayToCheck = cursor;
            long req = activeTargets.stream().filter(t -> t.isScheduledFor(dayToCheck)).count();
            if (req == 0) {
                // Rest day: habit streak remains unbroken
                cursor = cursor.minusDays(1);
                continue;
            }
            if (completionMap.getOrDefault(dayToCheck, 0L) >= req) {
                currentStreak++;
                cursor = cursor.minusDays(1);
            } else {
                break;
            }
        }

        // Best streak over last 90 days
        int bestStreak = 0;
        int tempStreak = 0;
        LocalDate bestCursor = startDate;
        while (!bestCursor.isAfter(today)) {
            LocalDate dayToCheck = bestCursor;
            long req = activeTargets.stream().filter(t -> t.isScheduledFor(dayToCheck)).count();
            if (req == 0) {
                bestCursor = bestCursor.plusDays(1);
                continue;
            }
            if (completionMap.getOrDefault(dayToCheck, 0L) >= req) {
                tempStreak++;
                if (tempStreak > bestStreak) {
                    bestStreak = tempStreak;
                }
            } else {
                tempStreak = 0;
            }
            bestCursor = bestCursor.plusDays(1);
        }

        return new int[]{currentStreak, Math.max(currentStreak, bestStreak)};
    }

    public DailyTargetDto toDto(DailyTarget target) {
        return new DailyTargetDto(
                target.getId(),
                target.getTitle(),
                target.getCategory(),
                target.isActive(),
                target.getSortOrder(),
                target.getFrequency(),
                target.getDaysOfWeek(),
                target.getTargetDate()
        );
    }
}
