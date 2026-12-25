package com.dinfolio.sync;

import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(
        name = "sync_idempotency",
        uniqueConstraints = @UniqueConstraint(name = "uq_sync_idemp_user_op", columnNames = {"user_id", "operation_id"})
)
public class SyncIdempotency {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "client_id", length = 80)
    private String clientId;

    @Column(name = "operation_id", nullable = false, length = 80)
    private String operationId;

    @Enumerated(EnumType.STRING)
    @Column(name = "module_name", nullable = false, length = 40)
    private SyncModule moduleName;

    @Column(name = "server_record_id")
    private Long serverRecordId;

    @Column(name = "resulting_version")
    private Long resultingVersion;

    @Column(nullable = false, length = 30)
    private String status = "APPLIED";

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    public SyncIdempotency() {}

    public SyncIdempotency(
            Long userId,
            String clientId,
            String operationId,
            SyncModule moduleName,
            Long serverRecordId,
            Long resultingVersion,
            String status
    ) {
        this.userId = userId;
        this.clientId = clientId;
        this.operationId = operationId;
        this.moduleName = moduleName;
        this.serverRecordId = serverRecordId;
        this.resultingVersion = resultingVersion;
        this.status = status;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public String getClientId() { return clientId; }
    public String getOperationId() { return operationId; }
    public SyncModule getModuleName() { return moduleName; }
    public Long getServerRecordId() { return serverRecordId; }
    public Long getResultingVersion() { return resultingVersion; }
    public String getStatus() { return status; }
    public Instant getCreatedAt() { return createdAt; }
}
