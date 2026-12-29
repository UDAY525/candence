package com.cadence.common;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class IdempotencyService {
    private static final Duration DEFAULT_TTL = Duration.ofHours(24);

    private final JdbcTemplate jdbcTemplate;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    public IdempotencyService(JdbcTemplate jdbcTemplate, ObjectMapper objectMapper, Clock clock) {
        this.jdbcTemplate = jdbcTemplate;
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    public record StoredResponse(int status, String bodyJson) {}

    public Optional<StoredResponse> findValid(String key, UUID userId, String endpoint) {
        if (key == null || key.isBlank()) {
            return Optional.empty();
        }
        String trimmed = key.trim();
        if (trimmed.length() > 128) {
            throw ApiException.badRequest("INVALID_IDEMPOTENCY_KEY", "Idempotency-Key must be at most 128 characters");
        }
        Instant now = Instant.now(clock);
        List<StoredResponse> rows = jdbcTemplate.query(
                """
                SELECT response_status, response_body::text
                FROM idempotency_keys
                WHERE idempotency_key = ? AND user_id = ? AND endpoint = ? AND expires_at > ?
                """,
                (rs, i) -> new StoredResponse(rs.getInt(1), rs.getString(2)),
                trimmed, userId, endpoint, Timestamp.from(now)
        );
        return rows.stream().findFirst();
    }

    public void store(String key, UUID userId, String endpoint, int status, Object body) {
        if (key == null || key.isBlank()) {
            return;
        }
        String trimmed = key.trim();
        try {
            String json = objectMapper.writeValueAsString(body);
            Instant now = Instant.now(clock);
            jdbcTemplate.update(
                    """
                    INSERT INTO idempotency_keys (idempotency_key, user_id, endpoint, response_status, response_body, expires_at, created_at)
                    VALUES (?, ?, ?, ?, ?::jsonb, ?, ?)
                    ON CONFLICT (idempotency_key, user_id, endpoint)
                    DO UPDATE SET response_status = EXCLUDED.response_status,
                                  response_body = EXCLUDED.response_body,
                                  expires_at = EXCLUDED.expires_at,
                                  created_at = EXCLUDED.created_at
                    """,
                    trimmed, userId, endpoint, status, json,
                    Timestamp.from(now.plus(DEFAULT_TTL)), Timestamp.from(now)
            );
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize idempotency response", e);
        }
    }

    public <T> T deserialize(String json, Class<T> type) {
        try {
            return objectMapper.readValue(json, type);
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to deserialize idempotency response", e);
        }
    }

    public int deleteExpired() {
        return jdbcTemplate.update(
                "DELETE FROM idempotency_keys WHERE expires_at <= ?",
                Timestamp.from(Instant.now(clock))
        );
    }
}
