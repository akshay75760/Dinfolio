package com.dinfolio.tiffin;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

public interface TiffinEntryRepository extends JpaRepository<TiffinEntry, Long> {

    Optional<TiffinEntry> findByUserIdAndEntryDate(Long userId, LocalDate entryDate);

    List<TiffinEntry> findByUserIdAndEntryDateBetweenOrderByEntryDateAsc(
            Long userId, LocalDate startDate, LocalDate endDate
    );
}
