package com.dinfolio.sync.dto;

import com.dinfolio.sync.SyncModule;
import com.dinfolio.sync.SyncOperationType;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.Map;

public record SyncPushRequest(
        @NotBlank(message = "clientId is required")
        String clientId,

        @NotEmpty(message = "At least one sync operation is required")
        @Valid
        List<SyncPushOperationDto> operations
) {
    public record SyncPushOperationDto(
            @NotBlank(message = "operationId is required")
            String operationId,

            @NotNull(message = "module is required")
            SyncModule module,

            @NotNull(message = "operationType is required")
            SyncOperationType operationType,

            Long recordId,
            Long expectedVersion,
            Map<String, Object> payload
    ) {}
}
