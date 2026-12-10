package com.dinfolio.auth;

import com.dinfolio.auth.dto.*;
import com.dinfolio.common.DateUtil;
import com.dinfolio.expense.MonthlyBudget;
import com.dinfolio.expense.MonthlyBudgetRepository;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.YearMonth;

@Service
public class AuthService {

    private final UserRepository userRepository;
    private final MonthlyBudgetRepository monthlyBudgetRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final boolean allowSignup;

    public AuthService(
            UserRepository userRepository,
            MonthlyBudgetRepository monthlyBudgetRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            @Value("${app.allow-signup:true}") boolean allowSignup
    ) {
        this.userRepository = userRepository;
        this.monthlyBudgetRepository = monthlyBudgetRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.allowSignup = allowSignup;
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (!allowSignup) {
            throw new AccessDeniedException("User registration is closed on this instance.");
        }

        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new IllegalArgumentException("An account with this email already exists.");
        }

        User user = new User(
                email,
                passwordEncoder.encode(request.password()),
                request.fullName().trim()
        );

        user = userRepository.save(user);
        String token = jwtService.generateToken(user);
        return new AuthResponse(token, toDto(user));
    }

    @Transactional(readOnly = true)
    public AuthResponse login(LoginRequest request) {
        String email = request.email().trim().toLowerCase();
        User user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new BadCredentialsException("Invalid email or password"));

        if (!passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new BadCredentialsException("Invalid email or password");
        }

        String token = jwtService.generateToken(user);
        return new AuthResponse(token, toDto(user));
    }

    @Transactional
    public UserDto updateBudget(Long userId, UpdateBudgetRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));

        String budgetMonth = DateUtil.parseYearMonth(request.month()).toString();
        MonthlyBudget monthlyBudget = monthlyBudgetRepository
                .findByUserIdAndBudgetMonth(userId, budgetMonth)
                .orElseGet(() -> new MonthlyBudget(userId, budgetMonth, request.monthlyBudget()));
        monthlyBudget.setAmount(request.monthlyBudget());
        monthlyBudgetRepository.save(monthlyBudget);

        return new UserDto(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                monthlyBudget.getAmount(),
                user.isDuesUnlocked()
        );
    }

    @Transactional(readOnly = true)
    public AuthResponse refreshToken(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        String token = jwtService.generateToken(user);
        return new AuthResponse(token, toDto(user));
    }

    @Transactional(readOnly = true)
    public UserDto getCurrentUser(Long userId) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        return toDto(user);
    }

    @Transactional
    public UserDto updateProfile(Long userId, UpdateProfileRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        user.setFullName(request.fullName().trim());
        user = userRepository.save(user);
        return toDto(user);
    }

    @Transactional
    public void changePassword(Long userId, ChangePasswordRequest request) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }
        user.setPasswordHash(passwordEncoder.encode(request.newPassword()));
        userRepository.save(user);
    }

    @Transactional
    public UserDto unlockDues(Long userId, UnlockDuesRequest request) {
        if (!"Nothing".equals(request.key().trim())) {
            throw new IllegalArgumentException("Invalid feature key.");
        }
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new IllegalArgumentException("User not found"));
        user.setDuesUnlocked(true);
        user = userRepository.save(user);
        return toDto(user);
    }

    public UserDto toDto(User user) {
        return new UserDto(
                user.getId(),
                user.getEmail(),
                user.getFullName(),
                user.getMonthlyBudget(),
                user.isDuesUnlocked()
        );
    }
}
