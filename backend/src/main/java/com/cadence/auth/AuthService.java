package com.cadence.auth;

import com.cadence.common.ApiException;
import com.cadence.common.HashUtils;
import com.cadence.config.AppProperties;
import com.cadence.user.UserDtos;
import com.cadence.user.UserEntity;
import com.cadence.user.UserRepository;
import com.cadence.workspace.WorkspaceEntity;
import com.cadence.workspace.WorkspaceMemberEntity;
import com.cadence.workspace.WorkspaceMemberRepository;
import com.cadence.workspace.WorkspaceRepository;
import com.cadence.workspace.WorkspaceService;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.UUID;

@Service
public class AuthService {
    private final UserRepository userRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final WorkspaceService workspaceService;
    private final WorkspaceMemberRepository memberRepository;
    private final WorkspaceRepository workspaceRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final AppProperties props;
    private final Clock clock;

    public AuthService(
            UserRepository userRepository,
            RefreshTokenRepository refreshTokenRepository,
            WorkspaceService workspaceService,
            WorkspaceMemberRepository memberRepository,
            WorkspaceRepository workspaceRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService,
            AppProperties props,
            Clock clock
    ) {
        this.userRepository = userRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.workspaceService = workspaceService;
        this.memberRepository = memberRepository;
        this.workspaceRepository = workspaceRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
        this.props = props;
        this.clock = clock;
    }

    public record AuthResult(AuthDtos.AuthResponse response, String refreshToken) {}

    @Transactional
    public AuthResult register(AuthDtos.RegisterRequest req, String userAgent) {
        String email = req.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw ApiException.conflict("EMAIL_ALREADY_EXISTS", "An account with this email already exists");
        }
        String timezone = validateTimezoneOrUtc(req.timezone());
        Instant now = Instant.now(clock);

        UserEntity user = new UserEntity();
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(req.password()));
        user.setDisplayName(req.displayName().trim());
        user.setTimezone(timezone);
        user.setCreatedAt(now);
        user.setUpdatedAt(now);
        user = userRepository.save(user);

        WorkspaceEntity personal = workspaceService.createPersonalWorkspace(user);
        String rawRefresh = createRefreshToken(user.getId(), UUID.randomUUID(), userAgent, now);
        String access = jwtService.issueAccessToken(user.getId(), user.getEmail());

        return new AuthResult(
                new AuthDtos.AuthResponse(
                        access,
                        props.jwt().accessTokenMinutes() * 60,
                        UserDtos.UserProfileResponse.from(user),
                        personal.getId()
                ),
                rawRefresh
        );
    }

    @Transactional
    public AuthResult login(AuthDtos.LoginRequest req, String userAgent) {
        String email = req.email().trim().toLowerCase();
        UserEntity user = userRepository.findByEmailIgnoreCase(email)
                .orElseThrow(() -> ApiException.unauthorized("INVALID_CREDENTIALS", "Invalid email or password"));
        if (!passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            throw ApiException.unauthorized("INVALID_CREDENTIALS", "Invalid email or password");
        }
        Instant now = Instant.now(clock);
        UUID personalWsId = findPersonalWorkspaceId(user.getId());
        String rawRefresh = createRefreshToken(user.getId(), UUID.randomUUID(), userAgent, now);
        String access = jwtService.issueAccessToken(user.getId(), user.getEmail());
        return new AuthResult(
                new AuthDtos.AuthResponse(
                        access,
                        props.jwt().accessTokenMinutes() * 60,
                        UserDtos.UserProfileResponse.from(user),
                        personalWsId
                ),
                rawRefresh
        );
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthResult refresh(String rawRefreshToken, String userAgent) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            throw ApiException.unauthorized("MISSING_REFRESH_TOKEN", "Refresh token cookie is required");
        }
        Instant now = Instant.now(clock);
        String hash = HashUtils.sha256Hex(rawRefreshToken);
        RefreshTokenEntity existing = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> ApiException.unauthorized("INVALID_REFRESH_TOKEN", "Refresh token is invalid"));

        // Reuse detection: if already used, revoke entire token family immediately (must commit!)
        if (existing.getUsedAt() != null) {
            refreshTokenRepository.revokeFamily(existing.getFamilyId(), now);
            throw ApiException.unauthorized("REFRESH_TOKEN_REUSED", "Refresh token reuse detected. Session family revoked.");
        }
        if (existing.getRevokedAt() != null) {
            throw ApiException.unauthorized("REFRESH_TOKEN_REVOKED", "Refresh token has been revoked");
        }
        if (existing.getExpiresAt().isBefore(now)) {
            throw ApiException.unauthorized("REFRESH_TOKEN_EXPIRED", "Refresh token has expired");
        }

        existing.setUsedAt(now);
        refreshTokenRepository.save(existing);

        UserEntity user = userRepository.findById(existing.getUserId())
                .orElseThrow(() -> ApiException.unauthorized("USER_NOT_FOUND", "User no longer exists"));
        String nextRawRefresh = createRefreshToken(user.getId(), existing.getFamilyId(), userAgent, now);
        String access = jwtService.issueAccessToken(user.getId(), user.getEmail());
        UUID personalWsId = findPersonalWorkspaceId(user.getId());

        return new AuthResult(
                new AuthDtos.AuthResponse(
                        access,
                        props.jwt().accessTokenMinutes() * 60,
                        UserDtos.UserProfileResponse.from(user),
                        personalWsId
                ),
                nextRawRefresh
        );
    }

    @Transactional
    public void logout(String rawRefreshToken) {
        if (rawRefreshToken == null || rawRefreshToken.isBlank()) {
            return;
        }
        Instant now = Instant.now(clock);
        String hash = HashUtils.sha256Hex(rawRefreshToken);
        refreshTokenRepository.findByTokenHash(hash)
                .ifPresent(token -> refreshTokenRepository.revokeFamily(token.getFamilyId(), now));
    }

    private String createRefreshToken(UUID userId, UUID familyId, String userAgent, Instant now) {
        String raw = HashUtils.randomOpaqueToken();
        RefreshTokenEntity entity = new RefreshTokenEntity();
        entity.setUserId(userId);
        entity.setFamilyId(familyId);
        entity.setTokenHash(HashUtils.sha256Hex(raw));
        entity.setExpiresAt(now.plus(props.jwt().refreshTokenDays(), ChronoUnit.DAYS));
        entity.setUserAgent(truncate(userAgent, 255));
        entity.setCreatedAt(now);
        refreshTokenRepository.save(entity);
        return raw;
    }

    private UUID findPersonalWorkspaceId(UUID userId) {
        for (WorkspaceMemberEntity m : memberRepository.findByUserId(userId)) {
            WorkspaceEntity ws = workspaceRepository.findById(m.getId().getWorkspaceId()).orElse(null);
            if (ws != null && ws.isPersonal()) {
                return ws.getId();
            }
        }
        return null;
    }

    private String validateTimezoneOrUtc(String tz) {
        if (tz == null || tz.isBlank()) return "UTC";
        try {
            return ZoneId.of(tz.trim()).getId();
        } catch (DateTimeException ex) {
            throw ApiException.badRequest("INVALID_TIMEZONE", "Invalid IANA timezone: " + tz);
        }
    }

    private String truncate(String s, int max) {
        if (s == null) return null;
        return s.length() <= max ? s : s.substring(0, max);
    }
}
