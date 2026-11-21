package com.dinfolio.learning;

import com.dinfolio.common.DateUtil;
import com.dinfolio.learning.dto.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.List;

@Service
public class LearningService {

    private final WeeklyLearningItemRepository learningRepository;

    public LearningService(WeeklyLearningItemRepository learningRepository) {
        this.learningRepository = learningRepository;
    }

    @Transactional
    public LearningItemDto createItem(Long userId, CreateLearningItemRequest request) {
        LocalDate inputDate = request.weekStartDate() != null ? request.weekStartDate() : DateUtil.todayIst();
        LocalDate weekMonday = DateUtil.toWeekMonday(inputDate);

        WeeklyLearningItem item = new WeeklyLearningItem(
                userId,
                weekMonday,
                request.title().trim(),
                request.itemType(),
                request.unitLabel().trim(),
                request.targetUnits(),
                request.notes() != null ? request.notes().trim() : null
        );

        item = learningRepository.save(item);
        return toDto(item);
    }

    @Transactional
    public LearningItemDto updateProgress(Long userId, Long itemId, UpdateProgressRequest request) {
        WeeklyLearningItem item = learningRepository.findByIdAndUserId(itemId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Learning item not found or access denied"));

        if (request.delta() != null) {
            item.setCompletedUnits(Math.max(0, item.getCompletedUnits() + request.delta()));
        } else if (request.completedUnits() != null) {
            item.setCompletedUnits(Math.max(0, request.completedUnits()));
        }

        if (request.status() != null) {
            item.setStatus(request.status());
        }

        if (request.notes() != null) {
            item.setNotes(request.notes().trim());
        }

        item = learningRepository.save(item);
        return toDto(item);
    }

    @Transactional
    public void deleteItem(Long userId, Long itemId) {
        WeeklyLearningItem item = learningRepository.findByIdAndUserId(itemId, userId)
                .orElseThrow(() -> new IllegalArgumentException("Learning item not found or access denied"));
        learningRepository.delete(item);
    }

    @Transactional(readOnly = true)
    public WeeklyLearningResponse getWeeklyItems(Long userId, LocalDate date) {
        LocalDate inputDate = date != null ? date : DateUtil.todayIst();
        LocalDate weekMonday = DateUtil.toWeekMonday(inputDate);

        List<WeeklyLearningItem> rawItems = learningRepository.findByUserIdAndWeekStartDateOrderByStatusAscIdAsc(userId, weekMonday);
        List<LearningItemDto> dtos = rawItems.stream().map(this::toDto).toList();

        int totalPlanned = rawItems.stream().mapToInt(WeeklyLearningItem::getTargetUnits).sum();
        int totalDone = rawItems.stream().mapToInt(WeeklyLearningItem::getCompletedUnits).sum();

        double coveragePct = 0.0;
        if (totalPlanned > 0) {
            coveragePct = Math.min(1.0, (double) totalDone / totalPlanned) * 100.0;
            coveragePct = Math.round(coveragePct * 10.0) / 10.0;
        }

        return new WeeklyLearningResponse(weekMonday, coveragePct, dtos);
    }

    public LearningItemDto toDto(WeeklyLearningItem item) {
        double progress = item.getTargetUnits() > 0
                ? Math.min(100.0, ((double) item.getCompletedUnits() / item.getTargetUnits()) * 100.0)
                : 0.0;

        return new LearningItemDto(
                item.getId(),
                item.getWeekStartDate(),
                item.getTitle(),
                item.getItemType(),
                item.getUnitLabel(),
                item.getTargetUnits(),
                item.getCompletedUnits(),
                Math.round(progress * 10.0) / 10.0,
                item.getStatus(),
                item.getNotes(),
                item.getUpdatedAt()
        );
    }
}
