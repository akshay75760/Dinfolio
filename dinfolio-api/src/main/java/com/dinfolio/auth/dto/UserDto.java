package com.dinfolio.auth.dto;

import java.math.BigDecimal;

public record UserDto(
        Long id,
        String email,
        String fullName,
        BigDecimal monthlyBudget,
        boolean duesUnlocked
) {}
