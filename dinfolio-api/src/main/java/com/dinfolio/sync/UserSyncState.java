package com.dinfolio.sync;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

import java.time.Instant;

@Entity
@Table(name = "user_sync_state")
public class UserSyncState {

    @Id
    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "latest_seq", nullable = false)
    private Long latestSeq = 0L;

    @Column(name = "min_valid_seq", nullable = false)
    private Long minValidSeq = 0L;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    public UserSyncState() {}

    public UserSyncState(Long userId) {
        this.userId = userId;
        this.latestSeq = 0L;
        this.minValidSeq = 0L;
        this.updatedAt = Instant.now();
    }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public Long getLatestSeq() { return latestSeq != null ? latestSeq : 0L; }
    public void setLatestSeq(Long latestSeq) { this.latestSeq = latestSeq; }

    public Long getMinValidSeq() { return minValidSeq != null ? minValidSeq : 0L; }
    public void setMinValidSeq(Long minValidSeq) { this.minValidSeq = minValidSeq; }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }
}
