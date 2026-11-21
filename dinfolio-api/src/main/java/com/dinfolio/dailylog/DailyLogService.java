package com.dinfolio.dailylog;

import com.dinfolio.common.DateUtil;
import com.dinfolio.dailylog.dto.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class DailyLogService {

    private final DailyLogRepository dailyLogRepository;

    public DailyLogService(DailyLogRepository dailyLogRepository) {
        this.dailyLogRepository = dailyLogRepository;
    }

    @Transactional
    public DailyLogDto createLog(Long userId, CreateDailyLogRequest request) {
        LocalDate logDate = request.logDate() != null ? request.logDate() : DateUtil.todayIst();

        DailyLog log = new DailyLog(
                userId,
                logDate,
                request.tag(),
                request.summary().trim(),
                request.timeSlot()
        );

        log = dailyLogRepository.save(log);
        return toDto(log);
    }

    @Transactional
    public DailyLogDto updateLog(Long userId, Long logId, UpdateDailyLogRequest request) {
        DailyLog log = dailyLogRepository.findByIdAndUserId(logId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Daily log entry not found or access denied"));

        log.setLogDate(request.logDate());
        log.setTag(request.tag());
        log.setSummary(request.summary().trim());
        log.setTimeSlot(request.timeSlot());

        log = dailyLogRepository.save(log);
        return toDto(log);
    }

    @Transactional
    public void deleteLog(Long userId, Long logId) {
        DailyLog log = dailyLogRepository.findByIdAndUserId(logId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Daily log entry not found or access denied"));
        dailyLogRepository.delete(log);
    }

    @Transactional(readOnly = true)
    public List<DailyLogDto> getLogsByDate(Long userId, LocalDate date) {
        LocalDate queryDate = date != null ? date : DateUtil.todayIst();
        return dailyLogRepository.findByUserIdAndLogDateOrderByCreatedAtAsc(userId, queryDate)
                .stream()
                .map(this::toDto)
                .toList();
    }

    public DailyLogDto toDto(DailyLog log) {
        return new DailyLogDto(
                log.getId(),
                log.getLogDate(),
                log.getTag(),
                log.getSummary(),
                log.getTimeSlot(),
                log.getCreatedAt()
        );
    }
}
