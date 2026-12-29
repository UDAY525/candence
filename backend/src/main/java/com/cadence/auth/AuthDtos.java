package com.cadence.auth;

import com.cadence.user.UserDtos;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.util.UUID;

public final class AuthDtos {
    private AuthDtos() {}

    public record RegisterRequest(
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(min = 8, max = 128) String password,
            @NotBlank @Size(min = 1, max = 100) String displayName,
            @Size(max = 64) String timezone
    ) {}

    public record LoginRequest(
            @NotBlank @Email @Size(max = 255) String email,
            @NotBlank @Size(min = 1, max = 128) String password
    ) {}

    public record AuthResponse(
            String accessToken,
            long expiresInSeconds,
            UserDtos.UserProfileResponse user,
            UUID personalWorkspaceId
    ) {}
}
