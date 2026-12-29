package com.cadence;

import java.time.*;

/**
 * Thread-safe mutable Clock used in integration tests to deterministically test
 * timer auto-complete sweepers, stale paused cleanup, 3:00 AM grace windows,
 * DST transitions, and workday-aware streak freezes.
 */
public class MutableClock extends Clock {
    private volatile Instant instant;
    private volatile ZoneId zone;

    public MutableClock(Instant initial, ZoneId zone) {
        this.instant = initial;
        this.zone = zone;
    }

    public void setInstant(Instant instant) {
        this.instant = instant;
    }

    public void advance(Duration duration) {
        this.instant = this.instant.plus(duration);
    }

    @Override
    public ZoneId getZone() {
        return zone;
    }

    @Override
    public Clock withZone(ZoneId zone) {
        return new Clock() {
            @Override public ZoneId getZone() { return zone; }
            @Override public Clock withZone(ZoneId z) { return MutableClock.this.withZone(z); }
            @Override public Instant instant() { return MutableClock.this.instant(); }
        };
    }

    @Override
    public Instant instant() {
        return instant;
    }
}
