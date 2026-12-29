package com.cadence.events;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Service
public class SseTicketService {
    private static final Logger log = LoggerFactory.getLogger(SseTicketService.class);
    private static final Duration TICKET_TTL = Duration.ofSeconds(30);
    private static final String KEY_PREFIX = "sse:ticket:";

    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;
    private final Clock clock;

    public SseTicketService(StringRedisTemplate redisTemplate, ObjectMapper objectMapper, Clock clock) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
        this.clock = clock;
    }

    public record TicketData(UUID userId, List<UUID> workspaceIds, Instant issuedAt) {}

    public String mintTicket(UUID userId, List<UUID> workspaceIds) {
        String ticket = UUID.randomUUID().toString();
        TicketData data = new TicketData(userId, workspaceIds, Instant.now(clock));
        try {
            String json = objectMapper.writeValueAsString(data);
            redisTemplate.opsForValue().set(KEY_PREFIX + ticket, json, TICKET_TTL);
            return ticket;
        } catch (JsonProcessingException e) {
            throw new IllegalStateException("Failed to serialize SSE ticket", e);
        }
    }

    public Optional<TicketData> consumeTicket(String ticket) {
        if (ticket == null || ticket.isBlank()) {
            return Optional.empty();
        }
        try {
            String json = redisTemplate.opsForValue().getAndDelete(KEY_PREFIX + ticket.trim());
            if (json == null) {
                return Optional.empty();
            }
            return Optional.of(objectMapper.readValue(json, TicketData.class));
        } catch (Exception ex) {
            log.warn("Failed to consume SSE ticket: {}", ex.getMessage());
            return Optional.empty();
        }
    }
}
