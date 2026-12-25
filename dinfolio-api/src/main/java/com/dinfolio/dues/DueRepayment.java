package com.dinfolio.dues;

import com.dinfolio.expense.PaymentMode;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "due_repayments")
public class DueRepayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "due_id", nullable = false)
    private Long dueId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Column(name = "repayment_date", nullable = false)
    private LocalDate repaymentDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_mode", nullable = false, length = 30)
    private PaymentMode paymentMode;

    @Column(length = 255)
    private String note;

    @Column(name = "record_type", length = 20)
    private String recordType = "REPAYMENT"; // REPAYMENT or ADDITION

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "version")
    private Long version = 1L;

    public DueRepayment() {}

    public DueRepayment(
            Long dueId,
            Long userId,
            BigDecimal amount,
            LocalDate repaymentDate,
            PaymentMode paymentMode,
            String note
    ) {
        this.dueId = dueId;
        this.userId = userId;
        this.amount = amount;
        this.repaymentDate = repaymentDate;
        this.paymentMode = paymentMode;
        this.note = note;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getDueId() { return dueId; }
    public void setDueId(Long dueId) { this.dueId = dueId; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public LocalDate getRepaymentDate() { return repaymentDate; }
    public void setRepaymentDate(LocalDate repaymentDate) { this.repaymentDate = repaymentDate; }

    public PaymentMode getPaymentMode() { return paymentMode; }
    public void setPaymentMode(PaymentMode paymentMode) { this.paymentMode = paymentMode; }

    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }

    public String getRecordType() {
        return "ADDITION".equals(recordType) ? "ADDITION" : "REPAYMENT";
    }
    public void setRecordType(String recordType) { this.recordType = recordType; }

    public Instant getCreatedAt() { return createdAt; }

    public Long getVersion() { return version != null ? version : 1L; }
    public void setVersion(Long version) { this.version = version; }
    public void bumpVersion() { this.version = getVersion() + 1L; }
}
