package com.cadence.analytics;

import com.cadence.user.UserEntity;
import com.cadence.user.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.List;
import java.util.UUID;

@Service
public class StreakService {
    public static final int MIN_SESSION_STATS_SEC = 60;
    public static final int MIN_DAILY_STREAK_FOCUS_SEC = 900; // 15 min
    public static final int MAX_FREEZES = 2;

    private final DailyUserStatsRepository statsRepository;
    private final UserRepository userRepository;
    private final Clock clock;

    public StreakService(DailyUserStatsRepository statsRepository, UserRepository userRepository, Clock clock) {
        this.statsRepository = statsRepository;
        this.userRepository = userRepository;
        this.clock = clock;
    }

    public static boolean isWorkDay(LocalDate date, short workDaysMask) {
        int bit = switch (date.getDayOfWeek()) {
            case MONDAY -> 1;
            case TUESDAY -> 2;
            case WEDNESDAY -> 4;
            case THURSDAY -> 8;
            case FRIDAY -> 16;
            case SATURDAY -> 32;
            case SUNDAY -> 64;
        };
        return (workDaysMask & bit) != 0;
    }

    @Transactional
    public void recordFocusSession(UUID userId, LocalDate localDate, int actualDurationSec) {
        if (actualDurationSec < MIN_SESSION_STATS_SEC) {
            return;
        }
        Instant now = Instant.now(clock);
        DailyUserStatsId id = new DailyUserStatsId(userId, localDate);
        DailyUserStatsEntity stats = statsRepository.findById(id).orElseGet(() -> {
            DailyUserStatsEntity s = new DailyUserStatsEntity();
            s.setId(id);
            return s;
        });
        stats.setFocusSeconds(stats.getFocusSeconds() + actualDurationSec);
        stats.setCompletedSessions(stats.getCompletedSessions() + 1);
        stats.setUpdatedAt(now);
        statsRepository.save(stats);

        if (stats.getFocusSeconds() >= MIN_DAILY_STREAK_FOCUS_SEC) {
            markStreakActive(userId, localDate, now);
        }
    }

    @Transactional
    public void recordStandupSubmitted(UUID userId, LocalDate localDate) {
        Instant now = Instant.now(clock);
        DailyUserStatsId id = new DailyUserStatsId(userId, localDate);
        DailyUserStatsEntity stats = statsRepository.findById(id).orElseGet(() -> {
            DailyUserStatsEntity s = new DailyUserStatsEntity();
            s.setId(id);
            return s;
        });
        if (!stats.isStandupSubmitted()) {
            stats.setStandupSubmitted(true);
            stats.setUpdatedAt(now);
            statsRepository.save(stats);
        }
        markStreakActive(userId, localDate, now);
    }

    @Transactional
    public void markStreakActive(UUID userId, LocalDate activeDate, Instant now) {
        UserEntity user = userRepository.findById(userId).orElse(null);
        if (user == null) return;

        LocalDate last = user.getLastActiveDate();
        if (last != null && !activeDate.isAfter(last)) {
            return; // Already counted this date (or earlier late-night grace)
        }

        int currentStreak = user.getCurrentStreak();
        int freezes = user.getStreakFreezes();
        short mask = user.getWorkDays();

        if (last == null) {
            currentStreak = 1;
        } else {
            // Count missed scheduled workdays strictly between last and activeDate
            int missedWorkDays = 0;
            LocalDate cursor = last.plusDays(1);
            while (cursor.isBefore(activeDate)) {
                if (isWorkDay(cursor, mask)) {
                    missedWorkDays++;
                }
                cursor = cursor.plusDays(1);
            }

            if (missedWorkDays == 0) {
                currentStreak += 1;
            } else if (missedWorkDays <= freezes) {
                freezes -= missedWorkDays;
                currentStreak += 1;
            } else {
                currentStreak = 1;
            }
        }

        // Earn 1 freeze every 7 consecutive workdays (up to max 2)
        if (currentStreak > 0 && currentStreak % 7 == 0 && freezes < MAX_FREEZES) {
            freezes += 1;
        }

        user.setCurrentStreak(currentStreak);
        if (currentStreak > user.getLongestStreak()) {
            user.setLongestStreak(currentStreak);
        }
        user.setStreakFreezes((short) freezes);
        user.setLastActiveDate(activeDate);
        user.setUpdatedAt(now);
        userRepository.save(user);
    }

    @Transactional
    public void evaluateMissedWorkdaysForUser(UserEntity user, LocalDate todayLocal) {
        LocalDate last = user.getLastActiveDate();
        if (last == null || user.getCurrentStreak() == 0) return;

        int missed = 0;
        LocalDate cursor = last.plusDays(1);
        while (cursor.isBefore(todayLocal)) {
            if (isWorkDay(cursor, user.getWorkDays())) {
                missed++;
            }
            cursor = cursor.plusDays(1);
        }
        if (missed == 0) return;

        int freezes = user.getStreakFreezes();
        if (missed <= freezes) {
            user.setStreakFreezes((short) (freezes - missed));
            // Advance lastActiveDate to day before today so we don't double-consume freezes on next sweep
            user.setLastActiveDate(todayLocal.minusDays(1));
        } else {
            user.setCurrentStreak(0);
        }
        user.setUpdatedAt(Instant.now(clock));
        userRepository.save(user);
    }

    @Transactional
    public int evaluateMissedWorkdaysForAllUsers() {
        Instant now = Instant.now(clock);
        List<UserEntity> users = userRepository.findAll();
        int evaluated = 0;
        for (UserEntity user : users) {
            if (user.getCurrentStreak() <= 0 || user.getLastActiveDate() == null) {
                continue;
            }
            LocalDate todayLocal = LocalDate.now(clock.withZone(ZoneId.of(user.getTimezone())));
            evaluateMissedWorkdaysForUser(user, todayLocal);
            evaluated++;
        }
        return evaluated;
    }
}
