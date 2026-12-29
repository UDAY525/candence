package com.cadence.common;

import com.cadence.config.AppProperties;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.script.DefaultRedisScript;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URI;
import java.util.List;

@Component
public class RateLimitFilter extends OncePerRequestFilter {
    private static final Logger log = LoggerFactory.getLogger(RateLimitFilter.class);
    private static final DefaultRedisScript<Long> INCR_WITH_EXPIRE = new DefaultRedisScript<>(
            "local c = redis.call('INCR', KEYS[1]); if c == 1 or redis.call('TTL', KEYS[1]) == -1 then redis.call('EXPIRE', KEYS[1], ARGV[1]); end; return c;",
            Long.class
    );

    private final StringRedisTemplate redisTemplate;
    private final AppProperties props;
    private final ObjectMapper objectMapper;

    public RateLimitFilter(StringRedisTemplate redisTemplate, AppProperties props, ObjectMapper objectMapper) {
        this.redisTemplate = redisTemplate;
        this.props = props;
        this.objectMapper = objectMapper;
    }

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        if (!props.rateLimit().enabled()) {
            return true;
        }
        String path = request.getRequestURI();
        return !("POST".equalsIgnoreCase(request.getMethod()) &&
                (path.equals("/api/v1/auth/login") || path.equals("/api/v1/auth/register")));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain filterChain)
            throws ServletException, IOException {
        String ip = extractClientIp(request);
        String key = "rl:auth:" + request.getRequestURI() + ":" + ip;
        int limit = props.rateLimit().authMaxRequests();
        int windowSec = props.rateLimit().authWindowSeconds();

        try {
            Long count = redisTemplate.execute(INCR_WITH_EXPIRE, List.of(key), String.valueOf(windowSec));
            if (count != null && count > limit) {
                response.setStatus(HttpStatus.TOO_MANY_REQUESTS.value());
                response.setContentType(MediaType.APPLICATION_PROBLEM_JSON_VALUE);
                response.setHeader("Retry-After", String.valueOf(windowSec));
                ProblemDetail pd = ProblemDetail.forStatusAndDetail(
                        HttpStatus.TOO_MANY_REQUESTS,
                        "Too many authentication attempts. Please try again shortly."
                );
                pd.setType(URI.create("https://cadence.app/errors/rate-limited"));
                pd.setTitle("Too Many Requests");
                pd.setProperty("errorCode", "RATE_LIMITED");
                objectMapper.writeValue(response.getOutputStream(), pd);
                return;
            }
        } catch (Exception ex) {
            log.warn("Redis rate limit check skipped due to error: {}", ex.getMessage());
        }

        filterChain.doFilter(request, response);
    }

    private String extractClientIp(HttpServletRequest request) {
        String xff = request.getHeader("X-Forwarded-For");
        if (xff != null && !xff.isBlank()) {
            return xff.split(",")[0].trim();
        }
        return request.getRemoteAddr();
    }
}
