package com.dinfolio.auth.dto;

public record AuthResponse(
        String token,
        UserDto user
) {}
