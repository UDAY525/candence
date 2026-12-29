package com.cadence.standup;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public record PlanItem(
        @Size(max = 64) String id,
        @NotBlank @Size(max = 200) String title,
        @Min(0) @Max(20) int estimatedPomodoros,
        boolean completed
) {
    public PlanItem withIdIfMissing() {
        String trimmedTitle = title == null ? "" : title.trim();
        if (id == null || id.isBlank()) {
            return new PlanItem(UUID.randomUUID().toString(), trimmedTitle, Math.max(0, estimatedPomodoros), completed);
        }
        return new PlanItem(id.trim(), trimmedTitle, Math.max(0, estimatedPomodoros), completed);
    }
}
