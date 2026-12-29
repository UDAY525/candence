package com.cadence.user;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public final class UserDtos {
    private UserDtos() {}

    public record UserProfileResponse(
            UUID id,
            String email,
            String displayName,
            String timezone,
            short workDays,
            int defaultFocusSec,
            int defaultBreakSec,
            int currentStreak,
            int longestStreak,
            short streakFreezes,
            LocalDate lastActiveDate,
            Instant createdAt
    ) {
        public static UserProfileResponse from(UserEntity u) {
            return new UserProfileResponse(
                    u.getId(), u.getEmail(), u.getDisplayName(), u.getTimezone(),
                    u.getWorkDays(), u.getDefaultFocusSec(), u.getDefaultBreakSec(),
                    u.getCurrentStreak(), u.getLongestStreak(), u.getStreakFreezes(),
                    u.getLastActiveDate(), u.getCreatedAt()
            );
        }
    }

    public record UpdatePreferencesRequest(
            @Size(min = 1, max = 100) String displayName,
            @Size(min = 1, max = 64) String timezone,
            @Min(1) @Max(127) Short workDays,
            @Min(300) @Max(7200) Integer defaultFocusSec,
            @Min(60) @Max(3600) Integer defaultBreakSec
    ) {}
}
