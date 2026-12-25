package com.dinfolio.expense;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(name = "recurring_bills")
public class RecurringBill {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 120)
    private String title;

    @Column(nullable = false, precision = 10, scale = 2)
    private BigDecimal amount;

    @Column(nullable = false, length = 50)
    private String category;

    @Enumerated(EnumType.STRING)
    @Column(name = "payment_mode", nullable = false, length = 30)
    private PaymentMode paymentMode;

    @Column(name = "due_day", nullable = false)
    private int dueDay = 1;

    @Column(name = "last_logged_month", length = 7)
    private String lastLoggedMonth;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "version")
    private Long version = 1L;

    public RecurringBill() {}

    public RecurringBill(Long userId, String title, BigDecimal amount, String category, PaymentMode paymentMode, int dueDay) {
        this.userId = userId;
        this.title = title;
        this.amount = amount;
        this.category = category;
        this.paymentMode = paymentMode;
        this.dueDay = dueDay;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }

    public BigDecimal getAmount() { return amount; }
    public void setAmount(BigDecimal amount) { this.amount = amount; }

    public String getCategory() { return category; }
    public void setCategory(String category) { this.category = category; }

    public PaymentMode getPaymentMode() { return paymentMode; }
    public void setPaymentMode(PaymentMode paymentMode) { this.paymentMode = paymentMode; }

    public int getDueDay() { return dueDay; }
    public void setDueDay(int dueDay) { this.dueDay = dueDay; }

    public String getLastLoggedMonth() { return lastLoggedMonth; }
    public void setLastLoggedMonth(String lastLoggedMonth) { this.lastLoggedMonth = lastLoggedMonth; }

    public Instant getCreatedAt() { return createdAt; }

    public Long getVersion() { return version != null ? version : 1L; }
    public void setVersion(Long version) { this.version = version; }
    public void bumpVersion() { this.version = getVersion() + 1L; }
}
