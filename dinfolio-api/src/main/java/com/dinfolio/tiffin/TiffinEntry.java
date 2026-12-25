package com.dinfolio.tiffin;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;

@Entity
@Table(
        name = "tiffin_entries",
        uniqueConstraints = @UniqueConstraint(name = "uq_tiffin_user_date", columnNames = {"user_id", "entry_date"})
)
public class TiffinEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "entry_date", nullable = false)
    private LocalDate entryDate;

    @Column(name = "lunch_received", nullable = false)
    private boolean lunchReceived = false;

    @Column(name = "lunch_time", length = 10)
    private String lunchTime;

    @Column(name = "lunch_note", length = 150)
    private String lunchNote;

    @Column(name = "lunch_price", precision = 10, scale = 2)
    private BigDecimal lunchPrice;

    @Column(name = "dinner_received", nullable = false)
    private boolean dinnerReceived = false;

    @Column(name = "dinner_time", length = 10)
    private String dinnerTime;

    @Column(name = "dinner_note", length = 150)
    private String dinnerNote;

    @Column(name = "dinner_price", precision = 10, scale = 2)
    private BigDecimal dinnerPrice;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt = Instant.now();

    @Column(name = "version")
    private Long version = 1L;

    public TiffinEntry() {}

    public TiffinEntry(Long userId, LocalDate entryDate) {
        this.userId = userId;
        this.entryDate = entryDate;
        this.updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public LocalDate getEntryDate() { return entryDate; }
    public void setEntryDate(LocalDate entryDate) { this.entryDate = entryDate; }

    public boolean isLunchReceived() { return lunchReceived; }
    public void setLunchReceived(boolean lunchReceived) {
        this.lunchReceived = lunchReceived;
        this.updatedAt = Instant.now();
    }

    public String getLunchTime() { return lunchTime; }
    public void setLunchTime(String lunchTime) {
        this.lunchTime = lunchTime;
        this.updatedAt = Instant.now();
    }

    public String getLunchNote() { return lunchNote; }
    public void setLunchNote(String lunchNote) {
        this.lunchNote = lunchNote;
        this.updatedAt = Instant.now();
    }

    public BigDecimal getLunchPrice() { return lunchPrice; }
    public void setLunchPrice(BigDecimal lunchPrice) {
        this.lunchPrice = lunchPrice;
        this.updatedAt = Instant.now();
    }

    public boolean isDinnerReceived() { return dinnerReceived; }
    public void setDinnerReceived(boolean dinnerReceived) {
        this.dinnerReceived = dinnerReceived;
        this.updatedAt = Instant.now();
    }

    public String getDinnerTime() { return dinnerTime; }
    public void setDinnerTime(String dinnerTime) {
        this.dinnerTime = dinnerTime;
        this.updatedAt = Instant.now();
    }

    public String getDinnerNote() { return dinnerNote; }
    public void setDinnerNote(String dinnerNote) {
        this.dinnerNote = dinnerNote;
        this.updatedAt = Instant.now();
    }

    public BigDecimal getDinnerPrice() { return dinnerPrice; }
    public void setDinnerPrice(BigDecimal dinnerPrice) {
        this.dinnerPrice = dinnerPrice;
        this.updatedAt = Instant.now();
    }

    public Instant getUpdatedAt() { return updatedAt; }
    public void setUpdatedAt(Instant updatedAt) { this.updatedAt = updatedAt; }

    public Long getVersion() { return version != null ? version : 1L; }
    public void setVersion(Long version) { this.version = version; }
    public void bumpVersion() { this.version = getVersion() + 1L; }
}
