package com.dinfolio.auth.dto;

import jakarta.validation.constraints.NotBlank;

public record UnlockDuesRequest(
        @NotBlank(message = "Key is required")
        String key
) {}
