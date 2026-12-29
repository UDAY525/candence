package com.cadence.timer;

import com.cadence.common.SecurityUtils;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.web.PageableDefault;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/timers")
@Tag(name = "Focus Timer")
public class TimerController {
    private final TimerService timerService;

    public TimerController(TimerService timerService) {
        this.timerService = timerService;
    }

    @GetMapping("/active")
    @Operation(summary = "Get active RUNNING or PAUSED focus session with serverNow timestamp")
    public TimerDtos.ActiveTimerEnvelope getActive() {
        return timerService.getActive(SecurityUtils.currentUserId());
    }

    @PostMapping("/start")
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Start a new focus/break session (idempotent; returns 409 with activeSession on conflict)")
    public TimerDtos.SessionResponse start(
            @Valid @RequestBody TimerDtos.StartTimerRequest req,
            @RequestHeader(value = "Idempotency-Key", required = false) String idempotencyKey
    ) {
        return timerService.startWithConflictFallback(SecurityUtils.currentUserId(), req, idempotencyKey);
    }

    @PostMapping("/{id}/pause")
    @Operation(summary = "Pause a running session")
    public TimerDtos.SessionResponse pause(@PathVariable UUID id) {
        return timerService.pause(SecurityUtils.currentUserId(), id);
    }

    @PostMapping("/{id}/resume")
    @Operation(summary = "Resume a paused session (auto-completes if remaining <= 0)")
    public TimerDtos.SessionResponse resume(@PathVariable UUID id) {
        return timerService.resume(SecurityUtils.currentUserId(), id);
    }

    @PostMapping("/{id}/complete")
    @Operation(summary = "Complete an active session early (records stats only if FOCUS and >= 60s)")
    public TimerDtos.SessionResponse complete(@PathVariable UUID id) {
        return timerService.complete(SecurityUtils.currentUserId(), id);
    }

    @PostMapping("/{id}/cancel")
    @Operation(summary = "Cancel an active session without counting toward stats")
    public TimerDtos.SessionResponse cancel(@PathVariable UUID id) {
        return timerService.cancel(SecurityUtils.currentUserId(), id);
    }

    @GetMapping("/history")
    @Operation(summary = "Get paginated focus session history")
    public Page<TimerDtos.SessionResponse> history(
            @RequestParam(required = false) LocalDate from,
            @RequestParam(required = false) LocalDate to,
            @RequestParam(required = false) UUID workspaceId,
            @PageableDefault(size = 20) Pageable pageable
    ) {
        return timerService.history(SecurityUtils.currentUserId(), from, to, workspaceId, pageable);
    }
}
