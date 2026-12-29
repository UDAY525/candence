package com.cadence;

import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;

import java.time.Clock;
import java.time.Instant;
import java.time.ZoneOffset;

@TestConfiguration
public class TestClockConfig {
    public static final Instant INITIAL_INSTANT = Instant.parse("2026-11-02T09:00:00Z"); // Monday

    @Bean
    @Primary
    public MutableClock mutableClock() {
        return new MutableClock(INITIAL_INSTANT, ZoneOffset.UTC);
    }
}
