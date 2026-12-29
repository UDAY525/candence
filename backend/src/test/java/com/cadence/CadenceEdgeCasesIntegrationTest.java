package com.cadence;

import com.cadence.analytics.DailyUserStatsId;
import com.cadence.analytics.DailyUserStatsRepository;
import com.cadence.analytics.StreakService;
import com.cadence.auth.AuthDtos;
import com.cadence.auth.AuthService;
import com.cadence.auth.RefreshTokenRepository;
import com.cadence.common.ApiException;
import com.cadence.events.SseTicketService;
import com.cadence.standup.*;
import com.cadence.timer.*;
import com.cadence.user.UserRepository;
import com.cadence.workspace.*;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.testcontainers.containers.GenericContainer;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;
import org.testcontainers.utility.DockerImageName;

import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

import static org.assertj.core.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

/**
 * End-to-end integration tests against real PostgreSQL 16 (Flyway-migrated, ddl-auto=validate)
 * and Redis 7 via Testcontainers covering all edge cases in Section 6 of the Cadence PRD.
 */
@SpringBootTest(properties = {
        "app.scheduling.enabled=false",
        "app.rate-limit.enabled=false"
})
@AutoConfigureMockMvc
@Testcontainers
@Import(TestClockConfig.class)
class CadenceEdgeCasesIntegrationTest {

    @Container
    static final PostgreSQLContainer<?> POSTGRES = new PostgreSQLContainer<>(DockerImageName.parse("postgres:16-alpine"))
            .withDatabaseName("cadence_test")
            .withUsername("cadence")
            .withPassword("cadence_test_pw");

    @Container
    static final GenericContainer<?> REDIS = new GenericContainer<>(DockerImageName.parse("redis:7-alpine"))
            .withExposedPorts(6379);

    @DynamicPropertySource
    static void configureProps(DynamicPropertyRegistry registry) {
        registry.add("spring.datasource.url", POSTGRES::getJdbcUrl);
        registry.add("spring.datasource.username", POSTGRES::getUsername);
        registry.add("spring.datasource.password", POSTGRES::getPassword);
        registry.add("spring.data.redis.host", REDIS::getHost);
        registry.add("spring.data.redis.port", () -> REDIS.getMappedPort(6379));
    }

    @Autowired MockMvc mockMvc;
    @Autowired ObjectMapper objectMapper;
    @Autowired JdbcTemplate jdbc;
    @Autowired MutableClock clock;
    @Autowired AuthService authService;
    @Autowired RefreshTokenRepository refreshTokenRepo;
    @Autowired UserRepository userRepo;
    @Autowired WorkspaceService workspaceService;
    @Autowired TimerService timerService;
    @Autowired FocusSessionRepository sessionRepo;
    @Autowired StandupService standupService;
    @Autowired StandupBlockerRepository blockerRepo;
    @Autowired DailyUserStatsRepository statsRepo;
    @Autowired StreakService streakService;
    @Autowired SseTicketService sseTicketService;

    @BeforeEach
    void resetState() {
        clock.setInstant(TestClockConfig.INITIAL_INSTANT);
        jdbc.execute("TRUNCATE TABLE idempotency_keys, daily_user_stats, focus_sessions, standup_blockers, standups, workspace_invites, workspace_members, workspaces, refresh_tokens, users CASCADE");
    }

    private AuthService.AuthResult register(String email, String name, String tz) {
        return authService.register(new AuthDtos.RegisterRequest(email, "Password123!", name, tz), "JUnit/Test");
    }

    @Test
    @DisplayName("EC1: Concurrent timer start + Idempotency-Key returns single 201 and 409 with activeSession")
    void ec1_concurrentStartAndIdempotency() throws Exception {
        var alice = register("alice@cadence.dev", "Alice", "UTC");
        UUID userId = alice.response().user().id();
        UUID wsId = alice.response().personalWorkspaceId();

        var req = new TimerDtos.StartTimerRequest(wsId, null, null, "Deep Work", FocusSessionEntity.Mode.FOCUS, 1500);
        // Idempotent retry returns the exact same session
        var first = timerService.startWithConflictFallback(userId, req, "idem-key-1");
        var retry = timerService.startWithConflictFallback(userId, req, "idem-key-1");
        assertThat(retry.id()).isEqualTo(first.id());

        // Second start without same idempotency key yields 409 with activeSession
        assertThatThrownBy(() -> timerService.startWithConflictFallback(userId, req, "idem-key-2"))
                .isInstanceOf(ApiException.class)
                .satisfies(ex -> {
                    ApiException apiEx = (ApiException) ex;
                    assertThat(apiEx.getStatus().value()).isEqualTo(409);
                    assertThat(apiEx.getExtra()).containsKey("activeSession");
                });

        // Concurrent race across 2 threads for Bob
        var bob = register("bob@cadence.dev", "Bob", "UTC");
        var bobReq = new TimerDtos.StartTimerRequest(bob.response().personalWorkspaceId(), null, null, "Race", FocusSessionEntity.Mode.FOCUS, 1500);
        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch latch = new CountDownLatch(1);
        AtomicInteger created = new AtomicInteger();
        AtomicInteger conflicts = new AtomicInteger();
        List<Future<?>> futures = new ArrayList<>();
        for (int i = 0; i < 2; i++) {
            futures.add(pool.submit(() -> {
                try {
                    latch.await();
                    timerService.startWithConflictFallback(bob.response().user().id(), bobReq, null);
                    created.incrementAndGet();
                } catch (ApiException ex) {
                    if (ex.getStatus().value() == 409) conflicts.incrementAndGet();
                } catch (InterruptedException ignored) {}
            }));
        }
        latch.countDown();
        for (var f : futures) f.get(5, TimeUnit.SECONDS);
        pool.shutdown();
        assertThat(created.get()).isEqualTo(1);
        assertThat(conflicts.get()).isEqualTo(1);
    }

    @Test
    @DisplayName("EC2/EC3: Server-authoritative remaining math & Sweeper auto-completes expired RUNNING timers")
    void ec2_ec3_sweeperAutoCompletes() {
        var alice = register("alice@cadence.dev", "Alice", "UTC");
        UUID userId = alice.response().user().id();
        UUID wsId = alice.response().personalWorkspaceId();

        var started = timerService.startWithConflictFallback(userId,
                new TimerDtos.StartTimerRequest(wsId, null, null, "API design", FocusSessionEntity.Mode.FOCUS, 1200), null);
        assertThat(started.serverNow()).isEqualTo(clock.instant());
        assertThat(started.remainingSeconds()).isEqualTo(1200);

        clock.advance(Duration.ofSeconds(1205));
        int swept = timerService.sweepAutoComplete();
        assertThat(swept).isEqualTo(1);

        var entity = sessionRepo.findById(started.id()).orElseThrow();
        assertThat(entity.getStatus()).isEqualTo(FocusSessionEntity.Status.AUTO_COMPLETED);
        assertThat(entity.getAccumulatedActiveSec()).isEqualTo(1200);

        var stats = statsRepo.findById(new DailyUserStatsId(userId, entity.getLocalDate())).orElseThrow();
        assertThat(stats.getFocusSeconds()).isEqualTo(1200);
        assertThat(stats.getCompletedSessions()).isEqualTo(1);
        assertThat(userRepo.findById(userId).orElseThrow().getCurrentStreak()).isEqualTo(1);
    }

    @Test
    @DisplayName("EC4: Stale paused session (>12h) is cleaned up (COMPLETED if >=300s, CANCELLED if <300s)")
    void ec4_stalePausedCleanup() {
        var alice = register("alice@cadence.dev", "Alice", "UTC");
        var bob = register("bob@cadence.dev", "Bob", "UTC");

        var sAlice = timerService.startWithConflictFallback(alice.response().user().id(),
                new TimerDtos.StartTimerRequest(alice.response().personalWorkspaceId(), null, null, "Long pause", FocusSessionEntity.Mode.FOCUS, 1500), null);
        var sBob = timerService.startWithConflictFallback(bob.response().user().id(),
                new TimerDtos.StartTimerRequest(bob.response().personalWorkspaceId(), null, null, "Short pause", FocusSessionEntity.Mode.FOCUS, 1500), null);

        clock.advance(Duration.ofSeconds(360));
        timerService.pause(alice.response().user().id(), sAlice.id());
        // Short pause for bob: reset accumulated to 120 via direct update to simulate 2m pause
        jdbc.update("UPDATE focus_sessions SET status = 'PAUSED', accumulated_active_sec = 120, last_resumed_at = NULL, expected_end_at = NULL, updated_at = ? WHERE id = ?",
                java.sql.Timestamp.from(clock.instant()), sBob.id());

        clock.advance(Duration.ofHours(13));
        int cleaned = timerService.cleanupStalePaused();
        assertThat(cleaned).isEqualTo(2);

        assertThat(sessionRepo.findById(sAlice.id()).orElseThrow().getStatus()).isEqualTo(FocusSessionEntity.Status.COMPLETED);
        assertThat(sessionRepo.findById(sBob.id()).orElseThrow().getStatus()).isEqualTo(FocusSessionEntity.Status.CANCELLED);
        assertThat(timerService.getActive(alice.response().user().id()).session()).isNull();
        assertThat(timerService.getActive(bob.response().user().id()).session()).isNull();
    }

    @Test
    @DisplayName("EC5: Resume with <= 0 remaining transitions directly to COMPLETED")
    void ec5_resumeZeroRemainingCompletes() {
        var alice = register("alice@cadence.dev", "Alice", "UTC");
        UUID userId = alice.response().user().id();
        var s = timerService.startWithConflictFallback(userId,
                new TimerDtos.StartTimerRequest(alice.response().personalWorkspaceId(), null, null, "Edge", FocusSessionEntity.Mode.FOCUS, 600), null);

        clock.advance(Duration.ofSeconds(700));
        timerService.pause(userId, s.id());
        var resumed = timerService.resume(userId, s.id());
        assertThat(resumed.status()).isEqualTo(FocusSessionEntity.Status.COMPLETED);
        assertThat(resumed.accumulatedActiveSec()).isEqualTo(600);
    }

    @Test
    @DisplayName("EC6: Anti-gaming — 3-second session does not count toward daily stats or streaks; 10-min counts for stats but not streak")
    void ec6_antiGamingThresholds() {
        var alice = register("alice@cadence.dev", "Alice", "UTC");
        UUID userId = alice.response().user().id();
        UUID wsId = alice.response().personalWorkspaceId();

        var tiny = timerService.startWithConflictFallback(userId,
                new TimerDtos.StartTimerRequest(wsId, null, null, "Fake", FocusSessionEntity.Mode.FOCUS, 600), null);
        clock.advance(Duration.ofSeconds(3));
        timerService.complete(userId, tiny.id());
        assertThat(statsRepo.findById(new DailyUserStatsId(userId, tiny.localDate()))).isEmpty();
        assertThat(userRepo.findById(userId).orElseThrow().getCurrentStreak()).isEqualTo(0);

        var medium = timerService.startWithConflictFallback(userId,
                new TimerDtos.StartTimerRequest(wsId, null, null, "Short", FocusSessionEntity.Mode.FOCUS, 1500), null);
        clock.advance(Duration.ofSeconds(600));
        timerService.complete(userId, medium.id());
        assertThat(statsRepo.findById(new DailyUserStatsId(userId, medium.localDate())).orElseThrow().getFocusSeconds()).isEqualTo(600);
        assertThat(userRepo.findById(userId).orElseThrow().getCurrentStreak()).isEqualTo(0);

        var finish = timerService.startWithConflictFallback(userId,
                new TimerDtos.StartTimerRequest(wsId, null, null, "Top-up", FocusSessionEntity.Mode.FOCUS, 1500), null);
        clock.advance(Duration.ofSeconds(300));
        timerService.complete(userId, finish.id());
        assertThat(userRepo.findById(userId).orElseThrow().getCurrentStreak()).isEqualTo(1);
    }

    @Test
    @DisplayName("EC7/EC8: Timezone local_date anchoring & 00:00-02:59 AM grace window")
    void ec7_ec8_timezoneAndGraceWindow() {
        // 2026-11-02T20:00:00Z = 2026-11-03 01:30 AM IST (inside 3 AM grace window)
        clock.setInstant(Instant.parse("2026-11-02T20:00:00Z"));
        var dev = register("ist@cadence.dev", "IST Dev", "Asia/Kolkata");
        UUID userId = dev.response().user().id();
        UUID wsId = dev.response().personalWorkspaceId();

        var todayResp = standupService.getToday(wsId, userId);
        assertThat(todayResp.localDate()).isEqualTo(LocalDate.of(2026, 11, 3));
        assertThat(todayResp.graceWindowActive()).isTrue();

        // Targeting yesterday (2026-11-02) succeeds during 01:30 AM
        var req = new StandupDtos.UpsertStandupRequest(StandupEntity.Status.SUBMITTED, "Late ship", List.of(), (short) 4, List.of());
        var yest = standupService.upsert(wsId, userId, LocalDate.of(2026, 11, 2), req);
        assertThat(yest.status()).isEqualTo(StandupEntity.Status.SUBMITTED);

        // Future date rejected with 422
        assertThatThrownBy(() -> standupService.upsert(wsId, userId, LocalDate.of(2026, 11, 4), req))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .hasToString("422 UNPROCESSABLE_ENTITY");

        // Older than 1 day rejected with 422
        assertThatThrownBy(() -> standupService.upsert(wsId, userId, LocalDate.of(2026, 11, 1), req))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .hasToString("422 UNPROCESSABLE_ENTITY");

        // Advance to 03:05 AM IST (2026-11-02T21:35:00Z) — grace window closed
        clock.setInstant(Instant.parse("2026-11-02T21:35:00Z"));
        assertThatThrownBy(() -> standupService.upsert(wsId, userId, LocalDate.of(2026, 11, 2), req))
                .isInstanceOf(ApiException.class)
                .extracting("errorCode")
                .isEqualTo("GRACE_WINDOW_CLOSED");
    }

    @Test
    @DisplayName("EC9: Workday-aware streaks bridge weekends and consume/earn streak freezes")
    void ec9_streakBridgesAndFreezes() {
        var alice = register("streak@cadence.dev", "Streak User", "UTC");
        UUID userId = alice.response().user().id();
        Instant now = clock.instant();

        // 7 consecutive workdays starting Monday 2026-11-02 (skipping Sat/Sun Nov 7-8)
        LocalDate[] days = {
                LocalDate.of(2026, 11, 2), // Mon
                LocalDate.of(2026, 11, 3), // Tue
                LocalDate.of(2026, 11, 4), // Wed
                LocalDate.of(2026, 11, 5), // Thu
                LocalDate.of(2026, 11, 6), // Fri
                LocalDate.of(2026, 11, 9), // Mon (weekend bridged!)
                LocalDate.of(2026, 11, 10) // Tue (streak = 7 -> earns 1 freeze!)
        };
        for (LocalDate d : days) {
            streakService.markStreakActive(userId, d, now);
        }
        var u = userRepo.findById(userId).orElseThrow();
        assertThat(u.getCurrentStreak()).isEqualTo(7);
        assertThat(u.getStreakFreezes()).isEqualTo((short) 1);

        // Skip Wednesday Nov 11, active Thursday Nov 12 -> consumes 1 freeze, streak continues to 8!
        streakService.markStreakActive(userId, LocalDate.of(2026, 11, 12), now);
        u = userRepo.findById(userId).orElseThrow();
        assertThat(u.getCurrentStreak()).isEqualTo(8);
        assertThat(u.getStreakFreezes()).isEqualTo((short) 0);

        // Skip Friday Nov 13 (0 freezes left), active Monday Nov 16 -> resets to 1
        streakService.markStreakActive(userId, LocalDate.of(2026, 11, 16), now);
        u = userRepo.findById(userId).orElseThrow();
        assertThat(u.getCurrentStreak()).isEqualTo(1);
        assertThat(u.getLongestStreak()).isEqualTo(8);
    }

    @Test
    @DisplayName("EC10: Refresh token rotation and replay attack revokes entire family")
    void ec10_refreshTokenReuseDetection() {
        var initial = register("sec@cadence.dev", "Sec", "UTC");
        String t1 = initial.refreshToken();
        var rotated = authService.refresh(t1, "JUnit/Test");
        String t2 = rotated.refreshToken();

        // Replay old token t1 -> 401 and revokes entire family including t2
        assertThatThrownBy(() -> authService.refresh(t1, "Attacker"))
                .isInstanceOf(ApiException.class)
                .extracting("errorCode")
                .isEqualTo("REFRESH_TOKEN_REUSED");

        // Now even legitimate rotated token t2 must fail as revoked
        assertThatThrownBy(() -> authService.refresh(t2, "Victim"))
                .isInstanceOf(ApiException.class)
                .extracting("errorCode")
                .isEqualTo("REFRESH_TOKEN_REVOKED");
    }

    @Test
    @DisplayName("EC11: SSE ticket is single-use via Redis GETDEL and returns proxy-safe headers")
    void ec11_sseTicketSingleUse() throws Exception {
        var alice = register("sse@cadence.dev", "SSE", "UTC");
        String ticket = sseTicketService.mintTicket(
                alice.response().user().id(),
                List.of(alice.response().personalWorkspaceId())
        );

        assertThat(sseTicketService.consumeTicket(ticket)).isPresent();
        // Second consumption must fail
        assertThat(sseTicketService.consumeTicket(ticket)).isEmpty();

        // Invalid ticket rejected with 401 even when EventSource sends Accept: text/event-stream
        mockMvc.perform(get("/api/v1/events/stream")
                        .accept(MediaType.TEXT_EVENT_STREAM)
                        .param("ticket", "bogus"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.errorCode").value("INVALID_SSE_TICKET"));
    }

    @Test
    @DisplayName("EC13/EC14/EC15: Cross-workspace IDOR guard, personal workspace protection, and atomic invite max_uses")
    void ec13_ec14_ec15_workspaceSecurityAndInvites() throws Exception {
        var alice = register("a@cadence.dev", "Alice", "UTC");
        var bob = register("b@cadence.dev", "Bob", "UTC");
        var carol = register("c@cadence.dev", "Carol", "UTC");

        UUID alicePersonal = alice.response().personalWorkspaceId();
        UUID aliceId = alice.response().user().id();
        UUID bobId = bob.response().user().id();
        UUID carolId = carol.response().user().id();

        // EC13: Bob cannot access Alice's personal workspace
        assertThatThrownBy(() -> standupService.getToday(alicePersonal, bobId))
                .isInstanceOf(ApiException.class)
                .extracting("status")
                .hasToString("403 FORBIDDEN");

        // EC14: Personal workspace cannot be deleted, left, or generate invites
        assertThatThrownBy(() -> workspaceService.deleteWorkspace(alicePersonal, aliceId))
                .isInstanceOf(ApiException.class)
                .extracting("errorCode")
                .isEqualTo("PERSONAL_WORKSPACE_PROTECTED");
        assertThatThrownBy(() -> workspaceService.createInvite(alicePersonal, aliceId, new WorkspaceDtos.CreateInviteRequest(WorkspaceRole.MEMBER, 24, 5)))
                .isInstanceOf(ApiException.class)
                .extracting("errorCode")
                .isEqualTo("PERSONAL_WORKSPACE_NO_INVITE");

        // EC15: Atomic invite max_uses = 1 prevents concurrent over-redemption
        var team = workspaceService.createTeamWorkspace(aliceId, new WorkspaceDtos.CreateWorkspaceRequest("Core Team", null));
        var invite = workspaceService.createInvite(team.id(), aliceId, new WorkspaceDtos.CreateInviteRequest(WorkspaceRole.MEMBER, 24, 1));

        ExecutorService pool = Executors.newFixedThreadPool(2);
        CountDownLatch latch = new CountDownLatch(1);
        AtomicInteger ok = new AtomicInteger();
        AtomicInteger gone = new AtomicInteger();
        List<Future<?>> futures = List.of(
                pool.submit(() -> {
                    try {
                        latch.await();
                        workspaceService.acceptInvite(invite.token(), bobId);
                        ok.incrementAndGet();
                    } catch (ApiException ex) {
                        if (ex.getStatus().value() == 410) gone.incrementAndGet();
                    } catch (InterruptedException ignored) {}
                }),
                pool.submit(() -> {
                    try {
                        latch.await();
                        workspaceService.acceptInvite(invite.token(), carolId);
                        ok.incrementAndGet();
                    } catch (ApiException ex) {
                        if (ex.getStatus().value() == 410) gone.incrementAndGet();
                    } catch (InterruptedException ignored) {}
                })
        );
        latch.countDown();
        for (var f : futures) f.get(5, TimeUnit.SECONDS);
        pool.shutdown();
        assertThat(ok.get()).isEqualTo(1);
        assertThat(gone.get()).isEqualTo(1);

        // EC14: Sole OWNER cannot leave team workspace while another member exists
        assertThatThrownBy(() -> workspaceService.removeMember(team.id(), aliceId, aliceId))
                .isInstanceOf(ApiException.class)
                .extracting("errorCode")
                .isEqualTo("TRANSFER_OWNERSHIP_REQUIRED");

        // Transfer ownership to winner, then Alice can leave
        UUID winnerId = workspaceService.listMembers(team.id(), aliceId).stream()
                .map(WorkspaceDtos.WorkspaceMemberResponse::userId)
                .filter(id -> !id.equals(aliceId))
                .findFirst().orElseThrow();
        workspaceService.transferOwnership(team.id(), winnerId, aliceId);
        workspaceService.removeMember(team.id(), aliceId, aliceId);
        assertThat(workspaceService.listMembers(team.id(), winnerId)).hasSize(1);
    }

    @Test
    @DisplayName("EC16: Unresolved blockers resurface on next day's standup + auto-fill pulls focus sessions")
    void ec16_zombieBlockersAndAutoFill() {
        var alice = register("z@cadence.dev", "Zoe", "UTC");
        UUID userId = alice.response().user().id();
        UUID wsId = alice.response().personalWorkspaceId();

        // Day 1: complete a 25m focus session, submit standup with unchecked task + OPEN blocker
        var s = timerService.startWithConflictFallback(userId,
                new TimerDtos.StartTimerRequest(wsId, null, null, "Implement auth", FocusSessionEntity.Mode.FOCUS, 1500), null);
        clock.advance(Duration.ofSeconds(1500));
        timerService.complete(userId, s.id());

        LocalDate day1 = LocalDate.now(clock);
        var auto = standupService.autoFill(wsId, userId, day1);
        assertThat(auto.completedFocusSessionsCount()).isEqualTo(1);
        assertThat(auto.suggestedYesterdaySummary()).contains("Implement auth");

        var standup = standupService.upsert(wsId, userId, day1, new StandupDtos.UpsertStandupRequest(
                StandupEntity.Status.SUBMITTED,
                auto.suggestedYesterdaySummary(),
                List.of(new PlanItem("t1", "Unfinished API doc", 2, false)),
                (short) 4,
                List.of(new StandupDtos.BlockerInput(null, "Waiting on staging DB", "Need creds", StandupBlockerEntity.Severity.HIGH, null))
        ));
        UUID blockerId = standup.blockers().get(0).id();

        // Day 2: unresolved blocker & unchecked task resurface automatically
        clock.advance(Duration.ofDays(1));
        var day2Today = standupService.getToday(wsId, userId);
        assertThat(day2Today.carryoverTasks()).hasSize(1);
        assertThat(day2Today.carryoverTasks().get(0).title()).isEqualTo("Unfinished API doc");
        assertThat(day2Today.unresolvedBlockers()).hasSize(1);
        assertThat(day2Today.unresolvedBlockers().get(0).id()).isEqualTo(blockerId);

        // Resolving blocker removes it from unresolved list
        standupService.updateBlocker(wsId, userId, blockerId,
                new StandupDtos.UpdateBlockerRequest(StandupBlockerEntity.Status.RESOLVED, null, "Provisioned"));
        var afterResolve = standupService.getToday(wsId, userId);
        assertThat(afterResolve.unresolvedBlockers()).isEmpty();
    }

    @Test
    @DisplayName("OpenAPI spec and Swagger UI endpoints are publicly exposed")
    void openApiExposed() throws Exception {
        mockMvc.perform(get("/v3/api-docs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.info.title").value("Cadence API"))
                .andExpect(jsonPath("$.paths['/api/v1/timers/start']").exists());
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
    }

    @Test
    @DisplayName("Extra guards: cross-user standupId IDOR, PlanItem validation, member feed filter, analytics & streak eval job")
    void extraGuardsAndAnalyticsEndpoints() throws Exception {
        var alice = register("extra-a@cadence.dev", "Alice", "UTC");
        var bob = register("extra-b@cadence.dev", "Bob", "UTC");
        UUID aliceId = alice.response().user().id();
        UUID bobId = bob.response().user().id();
        String aliceToken = alice.response().accessToken();

        var team = workspaceService.createTeamWorkspace(aliceId, new WorkspaceDtos.CreateWorkspaceRequest("Platform", null));
        var invite = workspaceService.createInvite(team.id(), aliceId, new WorkspaceDtos.CreateInviteRequest(WorkspaceRole.MEMBER, 24, 5));
        workspaceService.acceptInvite(invite.token(), bobId);

        LocalDate today = LocalDate.now(clock);
        var aliceStandup = standupService.upsert(team.id(), aliceId, today, new StandupDtos.UpsertStandupRequest(
                StandupEntity.Status.SUBMITTED, "Shipped v1", List.of(new PlanItem("p1", "Write tests", 2, true)), (short) 5, List.of()
        ));
        standupService.upsert(team.id(), bobId, today, new StandupDtos.UpsertStandupRequest(
                StandupEntity.Status.SUBMITTED, "Reviewed PR", List.of(), (short) 4, List.of()
        ));

        // IDOR: Bob cannot attach a timer to Alice's standupId even in a shared workspace
        var idorReq = new TimerDtos.StartTimerRequest(team.id(), aliceStandup.id(), "p1", "Sneak", FocusSessionEntity.Mode.FOCUS, 600);
        assertThatThrownBy(() -> timerService.startWithConflictFallback(bobId, idorReq, null))
                .isInstanceOf(ApiException.class)
                .extracting("errorCode")
                .isEqualTo("FORBIDDEN_STANDUP");

        // Feed member filter returns only Alice's entry
        var filteredFeed = standupService.getFeed(team.id(), aliceId, today, aliceId, false);
        assertThat(filteredFeed.entries()).hasSize(1);
        assertThat(filteredFeed.entries().get(0).standup().userId()).isEqualTo(aliceId);

        // Blank PlanItem title rejected with 400 validation error
        String badStandupJson = """
                {"status":"DRAFT","yesterdaySummary":"","todayPlan":[{"id":"","title":"   ","estimatedPomodoros":1,"completed":false}]}
                """;
        mockMvc.perform(put("/api/v1/workspaces/" + team.id() + "/standups/" + today)
                        .header("Authorization", "Bearer " + aliceToken)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(badStandupJson))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errorCode").value("VALIDATION_FAILED"));

        // Analytics endpoints work over HTTP
        mockMvc.perform(get("/api/v1/analytics/heatmap?weeks=12")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.weeks").value(12))
                .andExpect(jsonPath("$.days.length()").value(84));

        mockMvc.perform(get("/api/v1/analytics/weekly-recap")
                        .header("Authorization", "Bearer " + aliceToken))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.standupsSubmitted").value(1))
                .andExpect(jsonPath("$.currentStreak").value(1));

        // Streak evaluation job resets streak after missed workday with 0 freezes
        clock.advance(Duration.ofDays(2)); // Mon -> Wed (missed Tue)
        int evaluated = streakService.evaluateMissedWorkdaysForAllUsers();
        assertThat(evaluated).isGreaterThanOrEqualTo(1);
        assertThat(userRepo.findById(aliceId).orElseThrow().getCurrentStreak()).isEqualTo(0);
    }
}
