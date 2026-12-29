package com.cadence.events;

import com.cadence.common.SecurityUtils;
import com.cadence.workspace.WorkspaceService;
import com.fasterxml.jackson.databind.ObjectMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.net.URI;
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
    private final ObjectMapper objectMapper;
    private final Clock clock;

    public EventsController(
            SseTicketService ticketService,
            SseBroker sseBroker,
            WorkspaceService workspaceService,
            ObjectMapper objectMapper,
            Clock clock
    ) {
        this.ticketService = ticketService;
        this.sseBroker = sseBroker;
        this.workspaceService = workspaceService;
        this.objectMapper = objectMapper;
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
    public SseEmitter stream(@RequestParam String ticket, HttpServletResponse response) throws IOException {
        var ticketData = ticketService.consumeTicket(ticket);
        if (ticketData.isEmpty()) {
            // Write ProblemDetail directly so EventSource (Accept: text/event-stream) gets 401 instead of 406
            response.setStatus(HttpStatus.UNAUTHORIZED.value());
            response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
            ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                    HttpStatus.UNAUTHORIZED,
                    "SSE ticket is invalid, expired, or already used"
            );
            pd.setType(URI.create("https://cadence.app/errors/invalid-sse-ticket"));
            pd.setTitle("Unauthorized");
            pd.setProperty("errorCode", "INVALID_SSE_TICKET");
            objectMapper.writeValue(response.getOutputStream(), pd);
            response.flushBuffer();
            return null;
        }
        response.setHeader("Cache-Control", "no-cache");
        response.setHeader("X-Accel-Buffering", "no");
        return sseBroker.register(ticketData.get().userId(), ticketData.get().workspaceIds());
    }
}
