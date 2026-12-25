package com.dinfolio.expense;

import com.dinfolio.config.SecurityUtil;
import com.dinfolio.sync.SyncChangeRecorder;
import com.dinfolio.sync.SyncModule;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/v1/expense-categories")
@Tag(name = "Expense Categories", description = "Manage custom expense categories alongside default categories")
public class ExpenseCategoryController {

    private static final List<String> DEFAULT_CATEGORIES = List.of(
            "FOOD", "TRAVEL", "BILLS", "SHOPPING", "HEALTH", "OTHER"
    );

    private final ExpenseCategoryRepository categoryRepository;
    private final SyncChangeRecorder syncChangeRecorder;

    public ExpenseCategoryController(
            ExpenseCategoryRepository categoryRepository,
            SyncChangeRecorder syncChangeRecorder
    ) {
        this.categoryRepository = categoryRepository;
        this.syncChangeRecorder = syncChangeRecorder;
    }

    public record CreateCategoryRequest(
            @NotBlank(message = "Category name is required")
            @Size(max = 40, message = "Category name must be at most 40 characters")
            String name
    ) {}

    public record CustomCategoryDto(Long id, String name) {}

    public record CategoryListResponse(
            List<String> defaults,
            List<CustomCategoryDto> custom,
            List<String> all
    ) {}

    @GetMapping
    @Operation(summary = "Get default and custom expense categories")
    public ResponseEntity<CategoryListResponse> getCategories() {
        Long userId = SecurityUtil.getCurrentUserId();
        List<ExpenseCategory> customRows = categoryRepository.findByUserIdOrderByNameAsc(userId);
        List<CustomCategoryDto> custom = customRows.stream()
                .map(c -> new CustomCategoryDto(c.getId(), c.getName()))
                .toList();

        List<String> all = new ArrayList<>(DEFAULT_CATEGORIES);
        for (CustomCategoryDto c : custom) {
            if (!all.contains(c.name())) {
                all.add(c.name());
            }
        }
        return ResponseEntity.ok(new CategoryListResponse(DEFAULT_CATEGORIES, custom, all));
    }

    @PostMapping
    @Transactional
    @Operation(summary = "Add a custom expense category")
    public ResponseEntity<CustomCategoryDto> createCategory(@Valid @RequestBody CreateCategoryRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        String normalized = request.name().trim().toUpperCase();
        if (normalized.isEmpty() || "ALL".equals(normalized)) {
            throw new IllegalArgumentException("Invalid category name");
        }
        if (DEFAULT_CATEGORIES.contains(normalized) || categoryRepository.existsByUserIdAndNameIgnoreCase(userId, normalized)) {
            throw new IllegalArgumentException("Category '" + normalized + "' already exists");
        }
        ExpenseCategory saved = categoryRepository.save(new ExpenseCategory(userId, normalized));
        syncChangeRecorder.recordUpsert(userId, SyncModule.EXPENSE_CATEGORY, saved.getId(), saved.getVersion());
        return ResponseEntity.status(HttpStatus.CREATED).body(new CustomCategoryDto(saved.getId(), saved.getName()));
    }

    @DeleteMapping("/{id}")
    @Transactional
    @Operation(summary = "Delete a custom expense category")
    public ResponseEntity<Void> deleteCategory(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        ExpenseCategory cat = categoryRepository.findByIdAndUserId(id, userId)
                .orElseThrow(() -> new IllegalArgumentException("Custom category not found"));
        Long ver = cat.getVersion();
        categoryRepository.delete(cat);
        syncChangeRecorder.recordDelete(userId, SyncModule.EXPENSE_CATEGORY, id, ver);
        return ResponseEntity.noContent().build();
    }
}
