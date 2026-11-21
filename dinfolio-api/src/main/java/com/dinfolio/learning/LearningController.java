package com.dinfolio.learning;

import com.dinfolio.config.SecurityUtil;
import com.dinfolio.learning.dto.*;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/learning")
@Tag(name = "Weekly Learning", description = "Track books, courses, articles, and technical topics anchored to ISO Mondays with +1 progress increments")
public class LearningController {

    private final LearningService learningService;

    public LearningController(LearningService learningService) {
        this.learningService = learningService;
    }

    @GetMapping
    @Operation(summary = "Get learning items for a week (anchored to Monday) with coverage %")
    public ResponseEntity<WeeklyLearningResponse> getWeeklyItems(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate weekStart
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(learningService.getWeeklyItems(userId, weekStart));
    }

    @PostMapping
    @Operation(summary = "Add a new book, course, article, or tech topic to a week")
    public ResponseEntity<LearningItemDto> createItem(@Valid @RequestBody CreateLearningItemRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        LearningItemDto created = learningService.createItem(userId, request);
        return ResponseEntity.status(HttpStatus.CREATED).body(created);
    }

    @PatchMapping("/{id}/progress")
    @Operation(summary = "Increment covered units (e.g. delta: +1) or update completion units")
    public ResponseEntity<LearningItemDto> updateProgress(
            @PathVariable Long id,
            @RequestBody UpdateProgressRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(learningService.updateProgress(userId, id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Remove a learning item")
    public ResponseEntity<Void> deleteItem(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        learningService.deleteItem(userId, id);
        return ResponseEntity.noContent().build();
    }
}
