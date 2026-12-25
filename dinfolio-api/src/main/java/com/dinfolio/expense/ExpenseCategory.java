package com.dinfolio.expense;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(
        name = "expense_categories",
        uniqueConstraints = @UniqueConstraint(name = "uq_exp_cat_user_name", columnNames = {"user_id", "name"})
)
public class ExpenseCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false, length = 50)
    private String name;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt = Instant.now();

    @Column(name = "version")
    private Long version = 1L;

    public ExpenseCategory() {}

    public ExpenseCategory(Long userId, String name) {
        this.userId = userId;
        this.name = name;
        this.createdAt = Instant.now();
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }

    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }

    public String getName() { return name; }
    public void setName(String name) { this.name = name; }

    public Instant getCreatedAt() { return createdAt; }

    public Long getVersion() { return version != null ? version : 1L; }
    public void setVersion(Long version) { this.version = version; }
    public void bumpVersion() { this.version = getVersion() + 1L; }
}
