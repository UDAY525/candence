package com.cadence.user;

import com.cadence.common.ApiException;
import com.cadence.common.SecurityUtils;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Clock;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.ZoneId;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/users")
@Tag(name = "Users")
public class UserController {
    private final UserRepository userRepository;
    private final Clock clock;

    public UserController(UserRepository userRepository, Clock clock) {
        this.userRepository = userRepository;
        this.clock = clock;
    }

    @GetMapping("/me")
    @Operation(summary = "Get current authenticated user profile and streak summary")
    public UserDtos.UserProfileResponse me() {
        UUID userId = SecurityUtils.currentUserId();
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("USER_NOT_FOUND", "User not found"));
        return UserDtos.UserProfileResponse.from(user);
    }

    @PatchMapping("/me/preferences")
    @Transactional
    @Operation(summary = "Update user preferences (displayName, timezone, workDays, default timer lengths)")
    public UserDtos.UserProfileResponse updatePreferences(@Valid @RequestBody UserDtos.UpdatePreferencesRequest req) {
        UUID userId = SecurityUtils.currentUserId();
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("USER_NOT_FOUND", "User not found"));
        if (req.displayName() != null && !req.displayName().isBlank()) {
            user.setDisplayName(req.displayName().trim());
        }
        if (req.timezone() != null && !req.timezone().isBlank()) {
            try {
                ZoneId.of(req.timezone().trim());
            } catch (DateTimeException ex) {
                throw ApiException.badRequest("INVALID_TIMEZONE", "Invalid IANA timezone: " + req.timezone());
            }
            user.setTimezone(req.timezone().trim());
        }
        if (req.workDays() != null) {
            user.setWorkDays(req.workDays());
        }
        if (req.defaultFocusSec() != null) {
            user.setDefaultFocusSec(req.defaultFocusSec());
        }
        if (req.defaultBreakSec() != null) {
            user.setDefaultBreakSec(req.defaultBreakSec());
        }
        user.setUpdatedAt(Instant.now(clock));
        return UserDtos.UserProfileResponse.from(userRepository.save(user));
    }
}
