package com.cadence.events;

import com.cadence.common.ApiException;
import com.cadence.common.SecurityUtils;
import com.cadence.workspace.WorkspaceService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events")
@Tag(name = "Real-Time Events (SSE)")
public class EventsController {
    private final SseTicketService ticketService;
    private final SseBroker sseBroker;
    private final WorkspaceService workspaceService;
    private final Clock clock;

    public EventsController(
            SseTicketService ticketService,
            SseBroker sseBroker,
            WorkspaceService workspaceService,
            Clock clock
    ) {
        this.ticketService = ticketService;
        this.sseBroker = sseBroker;
        this.workspaceService = workspaceService;
        this.clock = clock;
    }

    public record TicketResponse(String ticket, int expiresInSeconds, Instant serverNow) {}

    @PostMapping("/ticket")
    @Operation(summary = "Mint a single-use 30-second SSE ticket (avoids JWT in URL query params)")
    public TicketResponse mintTicket() {
        UUID userId = SecurityUtils.currentUserId();
        List<UUID> workspaceIds = workspaceService.listWorkspaceIdsForUser(userId);
        String ticket = ticketService.mintTicket(userId, workspaceIds);
        return new TicketResponse(ticket, 30, Instant.now(clock));
    }

    @GetMapping(value = "/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    @Operation(summary = "Open Server-Sent Events stream using a single-use ticket")
    public SseEmitter stream(@RequestParam String ticket, HttpServletResponse response) {
        var ticketData = ticketService.consumeTicket(ticket)
                .orElseThrow(() -> ApiException.unauthorized("INVALID_SSE_TICKET", "SSE ticket is invalid, expired, or already used"));
        response.setHeader("Cache-Control", "no-cache");
        response.setHeader("X-Accel-Buffering", "no");
        return sseBroker.register(ticketData.userId(), ticketData.workspaceIds());
    }
}
