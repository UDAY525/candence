package com.cadence.events;

import java.time.Instant;
import java.util.Map;

public record DomainEvent(
        String type,
        Object payload,
        Instant serverNow
) {
    public static DomainEvent of(String type, Object payload, Instant now) {
        return new DomainEvent(type, payload, now);
    }

    public static DomainEvent presenceUpdated(Object userId, Object workspaceId, String status, String mode,
                                              String label, Instant expectedEndAt, Instant now) {
        return new DomainEvent("PRESENCE_UPDATED", Map.of(
                "userId", userId.toString(),
                "workspaceId", workspaceId.toString(),
                "status", status,
                "mode", mode == null ? "" : mode,
                "label", label == null ? "" : label,
                "expectedEndAt", expectedEndAt == null ? "" : expectedEndAt.toString()
        ), now);
    }
}
