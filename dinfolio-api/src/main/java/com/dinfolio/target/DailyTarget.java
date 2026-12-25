package com.dinfolio.target;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

@Entity
@Table(name = "daily_targets", indexes = {
        @Index(name = "idx_daily_targets_active", columnList = "user_id, is_active")
})
public class DailyTarget {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(length = 40)
    private String category;

    @Enumerated(EnumType.STRING)
    @Column(name = "frequency", length = 20, nullable = false)
    private TargetFrequency frequency = TargetFrequency.DAILY;

    @Column(name = "days_of_week", length = 100)
    private String daysOfWeek = "MON,TUE,WED,THU,FRI,SAT,SUN";

    @Column(name = "target_date")
    private LocalDate targetDate;

    @Column(name = "is_active", nullable = false)
    private boolean isActive = true;

    @Column(name = "sort_order", nullable = false)
    private int sortOrder = 0;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "version")
    private Long version = 1L;

    public DailyTarget() {}

    public DailyTarget(Long userId, String title, String category, int sortOrder) {
        this(userId, title, category, sortOrder, TargetFrequency.DAILY, "MON,TUE,WED,THU,FRI,SAT,SUN", null);
    }

    public DailyTarget(
            Long userId,
            String title,
            String category,
            int sortOrder,
            TargetFrequency frequency,
            String daysOfWeek,
            LocalDate targetDate
    ) {
        this.userId = userId;
        this.title = title;
        this.category = category;
        this.sortOrder = sortOrder;
        this.frequency = frequency != null ? frequency : TargetFrequency.DAILY;
        this.daysOfWeek = (daysOfWeek != null && !daysOfWeek.isBlank())
                ? daysOfWeek.trim().toUpperCase()
                : "MON,TUE,WED,THU,FRI,SAT,SUN";
        this.targetDate = targetDate;
        this.isActive = true;
        this.createdAt = Instant.now();
    }

    public boolean isScheduledFor(LocalDate date) {
        if (!this.isActive) {
            return false;
        }
        TargetFrequency freq = getFrequency();
        if (freq == TargetFrequency.DAILY) {
            return true;
        }
        if (freq == TargetFrequency.ONCE) {
            LocalDate d = this.targetDate != null
                    ? this.targetDate
                    : (this.createdAt != null
                            ? LocalDate.ofInstant(this.createdAt, ZoneId.of("Asia/Kolkata"))
                            : date);
            return date.equals(d);
        }
        if (freq == TargetFrequency.SPECIFIC_DAYS) {
            String dow = date.getDayOfWeek().name(); // MONDAY, TUESDAY...
            String dowShort = dow.substring(0, 3); // MON, TUE...
            String days = getDaysOfWeek().toUpperCase();
            return days.contains(dow) || days.contains(dowShort);
        }
        return true;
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

    public String getTitle() {
        return title;
    }

    public void setTitle(String title) {
        this.title = title;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public TargetFrequency getFrequency() {
        return frequency != null ? frequency : TargetFrequency.DAILY;
    }

    public void setFrequency(TargetFrequency frequency) {
        this.frequency = frequency != null ? frequency : TargetFrequency.DAILY;
    }

    public String getDaysOfWeek() {
        return (daysOfWeek != null && !daysOfWeek.isBlank())
                ? daysOfWeek
                : "MON,TUE,WED,THU,FRI,SAT,SUN";
    }

    public void setDaysOfWeek(String daysOfWeek) {
        this.daysOfWeek = (daysOfWeek != null && !daysOfWeek.isBlank())
                ? daysOfWeek.trim().toUpperCase()
                : "MON,TUE,WED,THU,FRI,SAT,SUN";
    }

    public LocalDate getTargetDate() {
        return targetDate;
    }

    public void setTargetDate(LocalDate targetDate) {
        this.targetDate = targetDate;
    }

    public boolean isActive() {
        return isActive;
    }

    public void setActive(boolean active) {
        isActive = active;
    }

    public int getSortOrder() {
        return sortOrder;
    }

    public void setSortOrder(int sortOrder) {
        this.sortOrder = sortOrder;
    }

    public Instant getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(Instant createdAt) {
        this.createdAt = createdAt;
    }

    public Long getVersion() { return version != null ? version : 1L; }
    public void setVersion(Long version) { this.version = version; }
    public void bumpVersion() { this.version = getVersion() + 1L; }
}
