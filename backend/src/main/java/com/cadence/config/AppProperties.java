package com.cadence.config;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.util.List;

@ConfigurationProperties(prefix = "app")
public record AppProperties(
        Jwt jwt,
        Cookie cookie,
        Cors cors,
        String frontendUrl,
        Mail mail,
        RateLimit rateLimit,
        Scheduling scheduling
) {
    public record Jwt(String secret, String issuer, long accessTokenMinutes, long refreshTokenDays) {}
    public record Cookie(boolean secure, String sameSite, String refreshName, String refreshPath) {}
    public record Cors(List<String> allowedOrigins) {}
    public record Mail(String from) {}
    public record RateLimit(boolean enabled, int authMaxRequests, int authWindowSeconds) {}
    public record Scheduling(boolean enabled) {}
}
