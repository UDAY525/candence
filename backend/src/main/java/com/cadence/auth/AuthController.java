package com.cadence.auth;

import com.cadence.config.AppProperties;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseCookie;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication")
public class AuthController {
    private final AuthService authService;
    private final AppProperties props;

    public AuthController(AuthService authService, AppProperties props) {
        this.authService = authService;
        this.props = props;
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Register a new user and auto-create a Personal Workspace")
    public AuthDtos.AuthResponse register(
            @Valid @RequestBody AuthDtos.RegisterRequest req,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        var result = authService.register(req, request.getHeader(HttpHeaders.USER_AGENT));
        writeRefreshCookie(response, result.refreshToken(), Duration.ofDays(props.jwt().refreshTokenDays()));
        return result.response();
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate and receive an access JWT + HttpOnly refresh cookie")
    public AuthDtos.AuthResponse login(
            @Valid @RequestBody AuthDtos.LoginRequest req,
            HttpServletRequest request,
            HttpServletResponse response
    ) {
        var result = authService.login(req, request.getHeader(HttpHeaders.USER_AGENT));
        writeRefreshCookie(response, result.refreshToken(), Duration.ofDays(props.jwt().refreshTokenDays()));
        return result.response();
    }

    @PostMapping("/refresh")
    @Operation(summary = "Rotate refresh token cookie; revokes token family on replay")
    public AuthDtos.AuthResponse refresh(HttpServletRequest request, HttpServletResponse response) {
        String raw = readRefreshCookie(request);
        try {
            var result = authService.refresh(raw, request.getHeader(HttpHeaders.USER_AGENT));
            writeRefreshCookie(response, result.refreshToken(), Duration.ofDays(props.jwt().refreshTokenDays()));
            return result.response();
        } catch (RuntimeException ex) {
            writeRefreshCookie(response, "", Duration.ZERO);
            throw ex;
        }
    }

    @PostMapping("/logout")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @Operation(summary = "Revoke refresh token family and clear cookie")
    public void logout(HttpServletRequest request, HttpServletResponse response) {
        String raw = readRefreshCookie(request);
        authService.logout(raw);
        writeRefreshCookie(response, "", Duration.ZERO);
    }

    private String readRefreshCookie(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) return null;
        for (Cookie c : cookies) {
            if (props.cookie().refreshName().equals(c.getName())) {
                return c.getValue();
            }
        }
        return null;
    }

    private void writeRefreshCookie(HttpServletResponse response, String value, Duration maxAge) {
        ResponseCookie cookie = ResponseCookie.from(props.cookie().refreshName(), value)
                .httpOnly(true)
                .secure(props.cookie().secure())
                .sameSite(props.cookie().sameSite())
                .path(props.cookie().refreshPath())
                .maxAge(maxAge)
                .build();
        response.addHeader(HttpHeaders.SET_COOKIE, cookie.toString());
    }
}
