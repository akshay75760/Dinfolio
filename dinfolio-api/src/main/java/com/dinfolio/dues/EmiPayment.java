package com.dinfolio.dues;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
        name = "emi_payments",
        uniqueConstraints = @UniqueConstraint(name = "uq_emi_payment_month", columnNames = {"emi_id", "paid_month"})
)
public class EmiPayment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "emi_id", nullable = false)
    private Long emiId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "paid_month", nullable = false, length = 7)
    private String paidMonth; // YYYY-MM

    @Column(name = "paid_date", nullable = false)
    private LocalDate paidDate;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "version")
    private Long version = 1L;

    public EmiPayment() {}

    public EmiPayment(Long emiId, Long userId, String paidMonth, LocalDate paidDate, BigDecimal amount) {
        this.emiId = emiId;
        this.userId = userId;
        this.paidMonth = paidMonth;
        this.paidDate = paidDate;
        this.amount = amount;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getEmiId() { return emiId; }
    public void setEmiId(Long emiId) { this.emiId = emiId; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public String getPaidMonth() { return paidMonth; }
    public void setPaidMonth(String paidMonth) { this.paidMonth = paidMonth; }

    public LocalDate getPaidDate() { return paidDate; }
    public void setPaidDate(LocalDate paidDate) { this.paidDate = paidDate; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public Instant getCreatedAt() { return createdAt; }

    public Long getVersion() { return version != null ? version : 1L; }
    public void setVersion(Long version) { this.version = version; }
    public void bumpVersion() { this.version = getVersion() + 1L; }
}
