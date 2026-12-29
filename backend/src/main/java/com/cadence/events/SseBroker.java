package com.cadence.events;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArraySet;

@Service
public class SseBroker {
    private static final Logger log = LoggerFactory.getLogger(SseBroker.class);
    private static final long EMITTER_TIMEOUT_MS = 60L * 60L * 1000L; // 1 hour

    private final ConcurrentHashMap<UUID, Set<SseEmitter>> userEmitters = new ConcurrentHashMap<>();
    private final ConcurrentHashMap<UUID, Set<SseEmitter>> workspaceEmitters = new ConcurrentHashMap<>();
    private final StringRedisTemplate redisTemplate;
    private final ObjectMapper objectMapper;

    public SseBroker(StringRedisTemplate redisTemplate, ObjectMapper objectMapper) {
        this.redisTemplate = redisTemplate;
        this.objectMapper = objectMapper;
    }

    public SseEmitter register(UUID userId, List<UUID> workspaceIds) {
        SseEmitter emitter = new SseEmitter(EMITTER_TIMEOUT_MS);
        userEmitters.computeIfAbsent(userId, k -> new CopyOnWriteArraySet<>()).add(emitter);
        for (UUID wsId : workspaceIds) {
            workspaceEmitters.computeIfAbsent(wsId, k -> new CopyOnWriteArraySet<>()).add(emitter);
        }

        Runnable cleanup = () -> {
            Set<SseEmitter> ue = userEmitters.get(userId);
            if (ue != null) {
                ue.remove(emitter);
                if (ue.isEmpty()) userEmitters.remove(userId);
            }
            for (UUID wsId : workspaceIds) {
                Set<SseEmitter> we = workspaceEmitters.get(wsId);
                if (we != null) {
                    we.remove(emitter);
                    if (we.isEmpty()) workspaceEmitters.remove(wsId);
                }
            }
        };
        emitter.onCompletion(cleanup);
        emitter.onTimeout(cleanup);
        emitter.onError(e -> cleanup.run());

        try {
            emitter.send(SseEmitter.event().comment("connected"));
        } catch (IOException ex) {
            cleanup.run();
        }
        return emitter;
    }

    public void publishToUser(UUID userId, DomainEvent event) {
        publish("events:user:" + userId, event);
    }

    public void publishToWorkspace(UUID workspaceId, DomainEvent event) {
        publish("events:workspace:" + workspaceId, event);
    }

    private void publish(String channel, DomainEvent event) {
        Runnable send = () -> {
            try {
                String json = objectMapper.writeValueAsString(event);
                redisTemplate.convertAndSend(channel, json);
            } catch (JsonProcessingException e) {
                log.warn("Failed to serialize event for channel {}: {}", channel, e.getMessage());
            } catch (Exception e) {
                log.warn("Redis publish failed for channel {}: {}", channel, e.getMessage());
            }
        };
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    send.run();
                }
            });
        } else {
            send.run();
        }
    }

    public void dispatchLocal(String channel, String payloadJson) {
        Set<SseEmitter> targets = null;
        if (channel.startsWith("events:user:")) {
            UUID userId = parseUuidSuffix(channel, "events:user:");
            if (userId != null) targets = userEmitters.get(userId);
        } else if (channel.startsWith("events:workspace:")) {
            UUID wsId = parseUuidSuffix(channel, "events:workspace:");
            if (wsId != null) targets = workspaceEmitters.get(wsId);
        }
        if (targets == null || targets.isEmpty()) {
            return;
        }
        String eventName = "message";
        try {
            var node = objectMapper.readTree(payloadJson);
            if (node.hasNonNull("type")) {
                eventName = node.get("type").asText();
            }
        } catch (Exception ignored) {}

        for (SseEmitter emitter : targets) {
            try {
                emitter.send(SseEmitter.event().name(eventName).data(payloadJson));
            } catch (Exception ex) {
                emitter.complete();
                targets.remove(emitter);
            }
        }
    }

    @Scheduled(fixedRate = 25000)
    public void sendHeartbeats() {
        for (Set<SseEmitter> emitters : userEmitters.values()) {
            for (SseEmitter emitter : emitters) {
                try {
                    emitter.send(SseEmitter.event().comment("ping"));
                } catch (Exception ex) {
                    emitter.complete();
                    emitters.remove(emitter);
                }
            }
        }
    }

    private UUID parseUuidSuffix(String channel, String prefix) {
        try {
            return UUID.fromString(channel.substring(prefix.length()));
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }
}
