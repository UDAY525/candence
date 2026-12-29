package com.cadence.timer;

import com.cadence.analytics.StreakService;
import com.cadence.common.IdempotencyService;
import net.javacrumbs.shedlock.spring.annotation.SchedulerLock;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

@Component
@ConditionalOnProperty(prefix = "app.scheduling", name = "enabled", havingValue = "true", matchIfMissing = true)
public class TimerJobs {
    private static final Logger log = LoggerFactory.getLogger(TimerJobs.class);

    private final TimerService timerService;
    private final IdempotencyService idempotencyService;
    private final StreakService streakService;

    public TimerJobs(TimerService timerService, IdempotencyService idempotencyService, StreakService streakService) {
        this.timerService = timerService;
        this.idempotencyService = idempotencyService;
        this.streakService = streakService;
    }

    @Scheduled(fixedDelay = 30000)
    @SchedulerLock(name = "timerAutoCompleteSweeper", lockAtMostFor = "PT25S", lockAtLeastFor = "PT5S")
    public void runAutoCompleteSweeper() {
        int completed = timerService.sweepAutoComplete();
        if (completed > 0) {
            log.info("Auto-completed {} expired focus sessions", completed);
        }
    }

    @Scheduled(fixedDelay = 900000)
    @SchedulerLock(name = "timerStalePausedCleanup", lockAtMostFor = "PT5M", lockAtLeastFor = "PT30S")
    public void runStalePausedCleanup() {
        int cleaned = timerService.cleanupStalePaused();
        if (cleaned > 0) {
            log.info("Cleaned up {} stale paused sessions", cleaned);
        }
    }

    @Scheduled(fixedDelay = 3600000)
    @SchedulerLock(name = "idempotencyKeysCleanup", lockAtMostFor = "PT5M", lockAtLeastFor = "PT30S")
    public void runIdempotencyCleanup() {
        int deleted = idempotencyService.deleteExpired();
        if (deleted > 0) {
            log.debug("Deleted {} expired idempotency keys", deleted);
        }
    }

    @Scheduled(fixedDelay = 3600000)
    @SchedulerLock(name = "streakEvaluationJob", lockAtMostFor = "PT5M", lockAtLeastFor = "PT30S")
    public void runStreakEvaluation() {
        int evaluated = streakService.evaluateMissedWorkdaysForAllUsers();
        if (evaluated > 0) {
            log.debug("Evaluated missed workdays for {} active-streak users", evaluated);
        }
    }
}
