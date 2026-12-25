package com.dinfolio.sync;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "sync_change_log", indexes = {
        @Index(name = "idx_sync_log_user_seq", columnList = "user_id, sync_seq")
})
public class SyncChangeLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "sync_seq", nullable = false)
    private Long syncSeq;

    @Enumerated(EnumType.STRING)
    @Column(name = "module_name", nullable = false, length = 40)
    private SyncModule moduleName;

    @Column(name = "record_id", nullable = false)
    private Long recordId;

    @Enumerated(EnumType.STRING)
    @Column(name = "operation_type", nullable = false, length = 20)
    private SyncOperationType operationType;

    @Column(name = "record_version", nullable = false)
    private Long recordVersion = 1L;

    @Column(name = "modified_at", nullable = false)
    private Instant modifiedAt = Instant.now();

    public SyncChangeLog() {}

    public SyncChangeLog(
            Long userId,
            Long syncSeq,
            SyncModule moduleName,
            Long recordId,
            SyncOperationType operationType,
            Long recordVersion
    ) {
        this.userId = userId;
        this.syncSeq = syncSeq;
        this.moduleName = moduleName;
        this.recordId = recordId;
        this.operationType = operationType;
        this.recordVersion = recordVersion != null ? recordVersion : 1L;
        this.modifiedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public Long getSyncSeq() { return syncSeq; }
    public void setSyncSeq(Long syncSeq) { this.syncSeq = syncSeq; }

    public SyncModule getModuleName() { return moduleName; }
    public void setModuleName(SyncModule moduleName) { this.moduleName = moduleName; }

    public Long getRecordId() { return recordId; }
    public void setRecordId(Long recordId) { this.recordId = recordId; }

    public SyncOperationType getOperationType() { return operationType; }
    public void setOperationType(SyncOperationType operationType) { this.operationType = operationType; }

    public Long getRecordVersion() { return recordVersion; }
    public void setRecordVersion(Long recordVersion) { this.recordVersion = recordVersion; }

    public Instant getModifiedAt() { return modifiedAt; }
    public void setModifiedAt(Instant modifiedAt) { this.modifiedAt = modifiedAt; }
}
