package com.dinfolio.weeklyreview;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
        name = "weekly_reviews",
        uniqueConstraints = @UniqueConstraint(name = "uq_weekly_review_user_week", columnNames = {"user_id", "week_start_date"}),
        indexes = @Index(name = "idx_weekly_reviews_user_week", columnList = "user_id, week_start_date")
)
public class WeeklyReview {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "week_start_date", nullable = false)
    private LocalDate weekStartDate;

    @Column(name = "went_well", length = 2000)
    private String wentWell;

    @Column(name = "lessons_learned", length = 2000)
    private String lessonsLearned;

    @Column(name = "challenges", length = 2000)
    private String challenges;

    @Column(name = "improvements", length = 2000)
    private String improvements;

    @Column(name = "next_week_priorities", length = 2000)
    private String nextWeekPriorities;

    @Column(name = "personal_notes", length = 2000)
    private String personalNotes;

    @Column(name = "satisfaction_rating")
    private Integer satisfactionRating;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @Column(name = "version")
    private Long version = 1L;

    public WeeklyReview() {}

    public WeeklyReview(Long userId, LocalDate weekStartDate) {
        this.userId = userId;
        this.weekStartDate = weekStartDate;
        Instant now = Instant.now();
        this.createdAt = now;
        this.updatedAt = now;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public LocalDate getWeekStartDate() { return weekStartDate; }
    public void setWeekStartDate(LocalDate weekStartDate) { this.weekStartDate = weekStartDate; }

    public String getWentWell() { return wentWell; }
    public void setWentWell(String wentWell) { this.wentWell = wentWell; }

    public String getLessonsLearned() { return lessonsLearned; }
    public void setLessonsLearned(String lessonsLearned) { this.lessonsLearned = lessonsLearned; }

    public String getChallenges() { return challenges; }
    public void setChallenges(String challenges) { this.challenges = challenges; }

    public String getImprovements() { return improvements; }
    public void setImprovements(String improvements) { this.improvements = improvements; }

    public String getNextWeekPriorities() { return nextWeekPriorities; }
    public void setNextWeekPriorities(String nextWeekPriorities) { this.nextWeekPriorities = nextWeekPriorities; }

    public String getPersonalNotes() { return personalNotes; }
    public void setPersonalNotes(String personalNotes) { this.personalNotes = personalNotes; }

    public Integer getSatisfactionRating() { return satisfactionRating; }
    public void setSatisfactionRating(Integer satisfactionRating) { this.satisfactionRating = satisfactionRating; }

    public Instant getCreatedAt() { return createdAt; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public Long getVersion() { return version != null ? version : 1L; }
    public void setVersion(Long version) { this.version = version; }
    public void bumpVersion() { this.version = getVersion() + 1L; }
}
