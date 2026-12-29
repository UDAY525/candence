package com.cadence.standup;

import java.util.UUID;

public record PlanItem(
        String id,
        String title,
        int estimatedPomodoros,
        boolean completed
) {
    public PlanItem withIdIfMissing() {
        if (id == null || id.isBlank()) {
            return new PlanItem(UUID.randomUUID().toString(), title, Math.max(0, estimatedPomodoros), completed);
        }
        return new PlanItem(id, title, Math.max(0, estimatedPomodoros), completed);
    }
}
