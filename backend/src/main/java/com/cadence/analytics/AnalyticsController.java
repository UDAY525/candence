package com.cadence.analytics;

import com.cadence.common.ApiException;
import com.cadence.common.SecurityUtils;
import com.cadence.user.UserEntity;
import com.cadence.user.UserRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.web.bind.annotation.*;

import java.time.*;
import java.util.*;

@RestController
@RequestMapping("/api/v1/analytics")
@Tag(name = "Analytics & Streaks")
public class AnalyticsController {
    private final DailyUserStatsRepository statsRepository;
    private final UserRepository userRepository;
    private final JdbcTemplate jdbcTemplate;
    private final Clock clock;

    public AnalyticsController(
            DailyUserStatsRepository statsRepository,
            UserRepository userRepository,
            JdbcTemplate jdbcTemplate,
            Clock clock
    ) {
        this.statsRepository = statsRepository;
        this.userRepository = userRepository;
        this.jdbcTemplate = jdbcTemplate;
        this.clock = clock;
    }

    public record HeatmapDay(LocalDate date, int focusMinutes, int completedSessions, boolean standupSubmitted) {}
    public record HeatmapResponse(LocalDate from, LocalDate to, int weeks, List<HeatmapDay> days) {}
    public record DailyBreakdown(LocalDate date, int focusMinutes, int completedSessions, boolean standupSubmitted) {}
    public record WeeklyRecapResponse(
            LocalDate weekStart,
            LocalDate weekEnd,
            double totalFocusHours,
            int totalCompletedSessions,
            int standupsSubmitted,
            int scheduledWorkDays,
            int standupConsistencyPct,
            Integer bestFocusHour,
            int blockersResolved,
            int currentStreak,
            int longestStreak,
            short streakFreezes,
            List<DailyBreakdown> daily
    ) {}

    @GetMapping("/heatmap")
    @Operation(summary = "Get daily focus minutes and standup completion flags for the heatmap")
    public HeatmapResponse heatmap(@RequestParam(defaultValue = "12") int weeks) {
        int clampedWeeks = Math.max(1, Math.min(52, weeks));
        UUID userId = SecurityUtils.currentUserId();
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("USER_NOT_FOUND", "User not found"));
        ZoneId zone = ZoneId.of(user.getTimezone());
        LocalDate to = LocalDate.now(clock.withZone(zone));
        LocalDate from = to.minusDays((clampedWeeks * 7L) - 1);

        Map<LocalDate, DailyUserStatsEntity> byDate = new HashMap<>();
        statsRepository.findRange(userId, from, to).forEach(s -> byDate.put(s.getId().getStatDate(), s));

        List<HeatmapDay> days = new ArrayList<>();
        for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) {
            DailyUserStatsEntity s = byDate.get(d);
            days.add(new HeatmapDay(
                    d,
                    s != null ? s.getFocusSeconds() / 60 : 0,
                    s != null ? s.getCompletedSessions() : 0,
                    s != null && s.isStandupSubmitted()
            ));
        }
        return new HeatmapResponse(from, to, clampedWeeks, days);
    }

    @GetMapping("/weekly-recap")
    @Operation(summary = "Get weekly digest summary including focus hours, consistency %, best focus hour, and streaks")
    public WeeklyRecapResponse weeklyRecap(@RequestParam(required = false) LocalDate weekStart) {
        UUID userId = SecurityUtils.currentUserId();
        UserEntity user = userRepository.findById(userId)
                .orElseThrow(() -> ApiException.notFound("USER_NOT_FOUND", "User not found"));
        ZoneId zone = ZoneId.of(user.getTimezone());
        LocalDate today = LocalDate.now(clock.withZone(zone));
        LocalDate start = weekStart != null
                ? weekStart
                : today.with(java.time.temporal.TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
        LocalDate end = start.plusDays(6);

        Map<LocalDate, DailyUserStatsEntity> byDate = new HashMap<>();
        statsRepository.findRange(userId, start, end).forEach(s -> byDate.put(s.getId().getStatDate(), s));

        int totalFocusSec = 0;
        int totalSessions = 0;
        int standups = 0;
        int scheduledWorkDays = 0;
        List<DailyBreakdown> daily = new ArrayList<>();

        for (LocalDate d = start; !d.isAfter(end); d = d.plusDays(1)) {
            DailyUserStatsEntity s = byDate.get(d);
            int sec = s != null ? s.getFocusSeconds() : 0;
            int cnt = s != null ? s.getCompletedSessions() : 0;
            boolean sub = s != null && s.isStandupSubmitted();
            totalFocusSec += sec;
            totalSessions += cnt;
            if (StreakService.isWorkDay(d, user.getWorkDays())) {
                scheduledWorkDays++;
                if (sub) standups++;
            } else if (sub) {
                standups++;
            }
            daily.add(new DailyBreakdown(d, sec / 60, cnt, sub));
        }

        int consistency = scheduledWorkDays == 0 ? 0 : Math.min(100, (int) Math.round((standups * 100.0) / scheduledWorkDays));

        Integer bestHour = findBestFocusHour(userId, start, end, zone);
        Integer blockersResolved = jdbcTemplate.queryForObject(
                """
                SELECT COUNT(*) FROM standup_blockers
                WHERE (author_id = ? OR resolved_by = ?)
                  AND status = 'RESOLVED'
                  AND resolved_at >= ? AND resolved_at < ?
                """,
                Integer.class,
                userId, userId,
                java.sql.Timestamp.from(start.atStartOfDay(zone).toInstant()),
                java.sql.Timestamp.from(end.plusDays(1).atStartOfDay(zone).toInstant())
        );

        return new WeeklyRecapResponse(
                start, end,
                Math.round((totalFocusSec / 3600.0) * 100.0) / 100.0,
                totalSessions, standups, scheduledWorkDays, consistency,
                bestHour, blockersResolved != null ? blockersResolved : 0,
                user.getCurrentStreak(), user.getLongestStreak(), user.getStreakFreezes(),
                daily
        );
    }

    private Integer findBestFocusHour(UUID userId, LocalDate start, LocalDate end, ZoneId zone) {
        Map<Integer, Integer> secondsByHour = new HashMap<>();
        jdbcTemplate.query(
                """
                SELECT started_at, accumulated_active_sec
                FROM focus_sessions
                WHERE user_id = ?
                  AND mode = 'FOCUS'
                  AND status IN ('COMPLETED', 'AUTO_COMPLETED')
                  AND local_date BETWEEN ? AND ?
                """,
                rs -> {
                    Instant started = rs.getTimestamp("started_at").toInstant();
                    int hour = started.atZone(zone).getHour();
                    secondsByHour.merge(hour, rs.getInt("accumulated_active_sec"), Integer::sum);
                },
                userId, java.sql.Date.valueOf(start), java.sql.Date.valueOf(end)
        );
        return secondsByHour.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey)
                .orElse(null);
    }
}
