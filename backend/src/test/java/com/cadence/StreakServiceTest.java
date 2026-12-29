package com.cadence;

import com.cadence.analytics.StreakService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

import static org.assertj.core.api.Assertions.assertThat;

class StreakServiceTest {

    @Test
    @DisplayName("Workday bitmask 31 matches Mon-Fri and excludes Sat-Sun")
    void workdayBitmaskMonFri() {
        short monFri = 31;
        assertThat(StreakService.isWorkDay(LocalDate.of(2026, 11, 2), monFri)).isTrue();  // Mon
        assertThat(StreakService.isWorkDay(LocalDate.of(2026, 11, 6), monFri)).isTrue();  // Fri
        assertThat(StreakService.isWorkDay(LocalDate.of(2026, 11, 7), monFri)).isFalse(); // Sat
        assertThat(StreakService.isWorkDay(LocalDate.of(2026, 11, 8), monFri)).isFalse(); // Sun
    }

    @Test
    @DisplayName("DST spring-forward elapsed duration uses UTC Instants accurately")
    void dstElapsedDurationAccurate() {
        ZoneId ny = ZoneId.of("America/New_York");
        // 2026-03-08 01:50 EST -> 2026-03-08 03:15 EDT is 25 real minutes (not 85!)
        Instant start = LocalDate.of(2026, 3, 8).atTime(1, 50).atZone(ny).toInstant();
        Instant end = LocalDate.of(2026, 3, 8).atTime(3, 15).atZone(ny).toInstant();
        assertThat(Duration.between(start, end).toMinutes()).isEqualTo(25);
    }
}
