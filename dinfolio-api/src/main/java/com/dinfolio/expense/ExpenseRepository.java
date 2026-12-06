package com.dinfolio.expense;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface ExpenseRepository extends JpaRepository<Expense, Long> {

    Optional<Expense> findByIdAndUserId(Long id, Long userId);

    void deleteByIdAndUserId(Long id, Long userId);

    List<Expense> findByUserIdAndSpentDateBetweenOrderBySpentDateDescIdDesc(
            Long userId, LocalDate start, LocalDate end
    );

    @Query("SELECT e FROM Expense e WHERE e.userId = :userId " +
           "AND e.spentDate >= :start AND e.spentDate <= :end " +
           "AND (:category IS NULL OR e.category = :category) " +
           "AND (:paymentMode IS NULL OR e.paymentMode = :paymentMode) " +
           "ORDER BY e.spentDate DESC, e.id DESC")
    List<Expense> findFilteredExpenses(
            @Param("userId") Long userId,
            @Param("start") LocalDate start,
            @Param("end") LocalDate end,
            @Param("category") Category category,
            @Param("paymentMode") PaymentMode paymentMode
    );

    @Query("SELECT COALESCE(SUM(e.amount), 0) FROM Expense e WHERE e.userId = :userId AND e.spentDate = :date")
    BigDecimal sumAmountByDate(@Param("userId") Long userId, @Param("date") LocalDate date);

    @Query("SELECT COALESCE(SUM(e.amount), 0) FROM Expense e WHERE e.userId = :userId AND e.spentDate = :date AND (:category IS NULL OR e.category = :category)")
    BigDecimal sumAmountByDateAndCategory(@Param("userId") Long userId, @Param("date") LocalDate date, @Param("category") Category category);

    @Query("SELECT COALESCE(SUM(e.amount), 0) FROM Expense e WHERE e.userId = :userId AND e.spentDate >= :start AND e.spentDate <= :end")
    BigDecimal sumAmountByDateRange(@Param("userId") Long userId, @Param("start") LocalDate start, @Param("end") LocalDate end);

    @Query("SELECT COALESCE(SUM(e.amount), 0) FROM Expense e WHERE e.userId = :userId AND e.spentDate >= :start AND e.spentDate <= :end AND (:category IS NULL OR e.category = :category)")
    BigDecimal sumAmountByDateRangeAndCategory(@Param("userId") Long userId, @Param("start") LocalDate start, @Param("end") LocalDate end, @Param("category") Category category);

    @Query("SELECT e.category, SUM(e.amount), COUNT(e) FROM Expense e " +
           "WHERE e.userId = :userId AND e.spentDate >= :start AND e.spentDate <= :end " +
           "GROUP BY e.category ORDER BY SUM(e.amount) DESC")
    List<Object[]> sumAmountByCategoryBetween(
            @Param("userId") Long userId,
            @Param("start") LocalDate start,
            @Param("end") LocalDate end
    );

    @Query("SELECT e.spentDate, SUM(e.amount) FROM Expense e " +
           "WHERE e.userId = :userId AND e.spentDate >= :start AND e.spentDate <= :end " +
           "GROUP BY e.spentDate ORDER BY e.spentDate ASC")
    List<Object[]> sumAmountByDateBetween(
            @Param("userId") Long userId,
            @Param("start") LocalDate start,
            @Param("end") LocalDate end
    );
}
