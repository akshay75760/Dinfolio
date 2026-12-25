package com.dinfolio.learning;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "weekly_learning_items", indexes = {
        @Index(name = "idx_learning_user_week", columnList = "user_id, week_start_date")
})
public class WeeklyLearningItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "week_start_date", nullable = false)
    private LocalDate weekStartDate;

    @Column(nullable = false, length = 180)
    private String title;

    @Enumerated(EnumType.STRING)
    @Column(name = "item_type", nullable = false, length = 20)
    private ItemType itemType;

    @Column(name = "unit_label", nullable = false, length = 30)
    private String unitLabel;

    @Column(name = "target_units", nullable = false)
    private int targetUnits;

    @Column(name = "completed_units", nullable = false)
    private int completedUnits = 0;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private LearningStatus status = LearningStatus.IN_PROGRESS;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @Column(name = "version")
    private Long version = 1L;

    public WeeklyLearningItem() {}

    public WeeklyLearningItem(Long userId, LocalDate weekStartDate, String title, ItemType itemType, String unitLabel, int targetUnits, String notes) {
        this.userId = userId;
        this.weekStartDate = weekStartDate;
        this.title = title;
        this.itemType = itemType;
        this.unitLabel = unitLabel;
        this.targetUnits = targetUnits;
        this.completedUnits = 0;
        this.status = LearningStatus.IN_PROGRESS;
        this.notes = notes;
        this.updatedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public LocalDate getWeekStartDate() {
        return weekStartDate;
    }

    public void setWeekStartDate(LocalDate weekStartDate) {
        this.weekStartDate = weekStartDate;
    }

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public ItemType getItemType() {
        return itemType;
    }

    public void setItemType(ItemType itemType) {
        this.itemType = itemType;
    }

    public String getUnitLabel() {
        return unitLabel;
    }

    public void setUnitLabel(String unitLabel) {
        this.unitLabel = unitLabel;
    }

    public int getTargetUnits() {
        return targetUnits;
    }

    public void setTargetUnits(int targetUnits) {
        this.targetUnits = targetUnits;
    }

    public int getCompletedUnits() {
        return completedUnits;
    }

    public void setCompletedUnits(int completedUnits) {
        this.completedUnits = completedUnits;
        if (this.completedUnits >= this.targetUnits && this.targetUnits > 0) {
            this.status = LearningStatus.DONE;
        }
        this.updatedAt = Instant.now();
    }

    public LearningStatus getStatus() {
        return status;
    }

    public void setStatus(LearningStatus status) {
        this.status = status;
        this.updatedAt = Instant.now();
    }

    public String getNotes() {
        return notes;
    }

    public void setNotes(String notes) {
        this.notes = notes;
    }

    public Instant getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(Instant updatedAt) {
        this.updatedAt = updatedAt;
    }

    public Long getVersion() { return version != null ? version : 1L; }
    public void setVersion(Long version) { this.version = version; }
    public void bumpVersion() { this.version = getVersion() + 1L; }
}
