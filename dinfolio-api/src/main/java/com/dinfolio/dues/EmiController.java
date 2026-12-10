package com.dinfolio.dues;

import com.dinfolio.config.SecurityUtil;
import com.dinfolio.dues.dto.CreateEmiRequest;
import com.dinfolio.dues.dto.EmiDashboardResponse;
import com.dinfolio.dues.dto.EmiPlanDto;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/dues/emis")
@Tag(name = "EMIs", description = "Manage monthly EMI schedules from start month to end month")
public class EmiController {

    private final EmiService emiService;

    public EmiController(EmiService emiService) {
        this.emiService = emiService;
    }

    @GetMapping
    @Operation(summary = "Get all EMI plans and month-by-month status")
    public ResponseEntity<EmiDashboardResponse> getDashboard() {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(emiService.getDashboard(userId));
    }

    @PostMapping
    @Operation(summary = "Create a new EMI plan")
    public ResponseEntity<EmiPlanDto> createEmi(@Valid @RequestBody CreateEmiRequest request) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.status(HttpStatus.CREATED).body(emiService.createEmi(userId, request));
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update an existing EMI plan")
    public ResponseEntity<EmiPlanDto> updateEmi(
            @PathVariable Long id,
            @Valid @RequestBody CreateEmiRequest request
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(emiService.updateEmi(userId, id, request));
    }

    @DeleteMapping("/{id}")
    @Operation(summary = "Delete an EMI plan and its payment history")
    public ResponseEntity<Void> deleteEmi(@PathVariable Long id) {
        Long userId = SecurityUtil.getCurrentUserId();
        emiService.deleteEmi(userId, id);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{id}/pay")
    @Operation(summary = "Mark an EMI month as settled/paid")
    public ResponseEntity<EmiPlanDto> markMonthPaid(
            @PathVariable Long id,
            @RequestParam(required = false) String month
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(emiService.markMonthPaid(userId, id, month));
    }

    @DeleteMapping("/{id}/pay")
    @Operation(summary = "Undo/unmark an EMI month payment")
    public ResponseEntity<EmiPlanDto> unmarkMonthPaid(
            @PathVariable Long id,
            @RequestParam(required = false) String month
    ) {
        Long userId = SecurityUtil.getCurrentUserId();
        return ResponseEntity.ok(emiService.unmarkMonthPaid(userId, id, month));
    }
}
