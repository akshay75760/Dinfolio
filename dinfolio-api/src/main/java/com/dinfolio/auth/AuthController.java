package com.dinfolio.auth;

import com.dinfolio.auth.dto.*;
import com.dinfolio.config.SecurityUtil;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication", description = "User registration, login, and profile budget management")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @Operation(summary = "Register owner account (gated by APP_ALLOW_SIGNUP)")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/login")
    @Operation(summary = "Login and receive a 14-day JWT Bearer token")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        AuthResponse response = authService.login(request);
        return ResponseEntity.ok(response);
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user profile")
    public ResponseEntity<UserDto> getMe() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(authService.getCurrentUser(userId));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Refresh JWT token for another 24 hours if current token is still valid")
    public ResponseEntity<AuthResponse> refreshToken() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(authService.refreshToken(userId));
    }

    @PatchMapping("/budget")
    @Operation(summary = "Update monthly spending budget limit")
    public ResponseEntity<UserDto> updateBudget(@Valid @RequestBody UpdateBudgetRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(authService.updateBudget(userId, request));
    }

    @PatchMapping("/profile")
    @Operation(summary = "Update user full name")
    public ResponseEntity<UserDto> updateProfile(@Valid @RequestBody UpdateProfileRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(authService.updateProfile(userId, request));
    }

    @PatchMapping("/password")
    @Operation(summary = "Change user password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody ChangePasswordRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        authService.changePassword(userId, request);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/unlock-dues")
    @Operation(summary = "Unlock the Dues module permanently with the feature key")
    public ResponseEntity<UserDto> unlockDues(@Valid @RequestBody UnlockDuesRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(authService.unlockDues(userId, request));
    }
}
