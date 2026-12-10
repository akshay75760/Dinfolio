package com.dinfolio.dues;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface DueEntryRepository extends JpaRepository<DueEntry, Long> {

    List<DueEntry> findByUserIdOrderByTransactionDateDescIdDesc(Long userId);

    Optional<DueEntry> findByIdAndUserId(Long id, Long userId);
}
