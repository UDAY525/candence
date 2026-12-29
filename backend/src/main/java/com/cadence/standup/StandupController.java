package com.cadence.standup;

import com.cadence.common.SecurityUtils;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/workspaces/{wsId}")
@Tag(name = "Standups & Blockers")
public class StandupController {
    private final StandupService standupService;

    public StandupController(StandupService standupService) {
        this.standupService = standupService;
    }

    @GetMapping("/standups/today")
    @Operation(summary = "Get today's standup, carryover tasks, and unresolved blockers")
    public StandupDtos.TodayStandupResponse getToday(@PathVariable UUID wsId) {
        return standupService.getToday(wsId, SecurityUtils.currentUserId());
    }

    @PutMapping("/standups/{date}")
    @Operation(summary = "Upsert draft or submit standup (supports 00:00-02:59 AM grace window for yesterday)")
    public StandupDtos.StandupResponse upsert(
            @PathVariable UUID wsId,
            @PathVariable LocalDate date,
            @Valid @RequestBody StandupDtos.UpsertStandupRequest req
    ) {
        return standupService.upsert(wsId, SecurityUtils.currentUserId(), date, req);
    }

    @PostMapping("/standups/{date}/auto-fill")
    @Operation(summary = "Generate standup summary from completed focus sessions and checked tasks")
    public StandupDtos.AutoFillResponse autoFill(@PathVariable UUID wsId, @PathVariable LocalDate date) {
        return standupService.autoFill(wsId, SecurityUtils.currentUserId(), date);
    }

    @GetMapping("/standups/feed")
    @Operation(summary = "List team standup feed and pending members for a given date")
    public StandupDtos.StandupFeedResponse feed(
            @PathVariable UUID wsId,
            @RequestParam(required = false) LocalDate date,
            @RequestParam(required = false) UUID userId,
            @RequestParam(defaultValue = "false") boolean onlyBlocked
    ) {
        return standupService.getFeed(wsId, SecurityUtils.currentUserId(), date, userId, onlyBlocked);
    }

    @PatchMapping("/blockers/{blockerId}")
    @Operation(summary = "Update blocker status (ACKNOWLEDGED / RESOLVED), assignee, or resolution note")
    public StandupDtos.BlockerResponse updateBlocker(
            @PathVariable UUID wsId,
            @PathVariable UUID blockerId,
            @Valid @RequestBody StandupDtos.UpdateBlockerRequest req
    ) {
        return standupService.updateBlocker(wsId, SecurityUtils.currentUserId(), blockerId, req);
    }
}
