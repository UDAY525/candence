package com.cadence.config;

import jakarta.annotation.PostConstruct;
import org.springframework.context.annotation.Profile;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

/**
 * Fails fast on production startup if the JWT signing key is missing, too weak,
 * or still matches the public local-development placeholder.
 */
@Component
@Profile("prod")
public class ProdConfigValidator {
    private static final String DEV_SECRET =
            "Y2FkZW5jZS1sb2NhbC1kZXYtand0LXNlY3JldC1rZXktbXVzdC1iZS1jaGFuZ2VkLWluLXByb2QtMjAyNg==";

    private final AppProperties props;

    public ProdConfigValidator(AppProperties props) {
        this.props = props;
    }

    @PostConstruct
    public void validate() {
        String secret = props.jwt() != null ? props.jwt().secret() : null;
        if (secret == null || secret.isBlank() || DEV_SECRET.equals(secret.trim())) {
            throw new IllegalStateException(
                    "Production startup aborted: set a unique 256-bit JWT_SECRET environment variable."
            );
        }
        int byteLen;
        try {
            byte[] decoded = Base64.getDecoder().decode(secret.trim());
            byteLen = decoded.length >= 32 ? decoded.length : secret.trim().getBytes(StandardCharsets.UTF_8).length;
        } catch (IllegalArgumentException ex) {
            byteLen = secret.trim().getBytes(StandardCharsets.UTF_8).length;
        }
        if (byteLen < 32) {
            throw new IllegalStateException(
                    "Production startup aborted: JWT_SECRET must be at least 32 bytes (256 bits)."
            );
        }
    }
}
