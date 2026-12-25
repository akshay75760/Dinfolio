package com.dinfolio.target;

import jakarta.persistence.*;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "target_completions",
        uniqueConstraints = {
                @UniqueConstraint(name = "uq_target_day", columnNames = {"target_id", "completed_date"})
        },
        indexes = {
                @Index(name = "idx_target_comp_user_date", columnList = "user_id, completed_date")
        }
)
public class TargetCompletion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "target_id", nullable = false)
    private Long targetId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "completed_date", nullable = false)
    private LocalDate completedDate;

    @Column(name = "is_completed", nullable = false)
    private boolean isCompleted = true;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @Column(name = "version")
    private Long version = 1L;

    public TargetCompletion() {}

    public TargetCompletion(Long targetId, Long userId, LocalDate completedDate, boolean isCompleted) {
        this.targetId = targetId;
        this.userId = userId;
        this.completedDate = completedDate;
        this.isCompleted = isCompleted;
        this.updatedAt = Instant.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getTargetId() {
        return targetId;
    }

    public void setTargetId(Long targetId) {
        this.targetId = targetId;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public LocalDate getCompletedDate() {
        return completedDate;
    }

    public void setCompletedDate(LocalDate completedDate) {
        this.completedDate = completedDate;
    }

    public boolean isCompleted() {
        return isCompleted;
    }

    public void setCompleted(boolean completed) {
        isCompleted = completed;
        this.updatedAt = Instant.now();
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
