package com.cadence.events;

import org.springframework.data.redis.connection.Message;
import org.springframework.data.redis.connection.MessageListener;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;

@Component
public class RedisEventListener implements MessageListener {
    private final SseBroker sseBroker;

    public RedisEventListener(SseBroker sseBroker) {
        this.sseBroker = sseBroker;
    }

    @Override
    public void onMessage(Message message, byte[] pattern) {
        String channel = new String(message.getChannel(), StandardCharsets.UTF_8);
        String body = new String(message.getBody(), StandardCharsets.UTF_8);
        sseBroker.dispatchLocal(channel, body);
    }
}
