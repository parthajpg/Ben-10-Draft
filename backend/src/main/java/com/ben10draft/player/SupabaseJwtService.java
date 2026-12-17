package com.ben10draft.player;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class SupabaseJwtService {

    public record VerifiedUser(String authUserId, String email, String displayName, String avatarUrl) {}

    private record CachedEntry(VerifiedUser user, long expiresAtMs) {}

    private final String supabaseUrl;
    private final String supabaseAnonKey;
    private final ObjectMapper mapper;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(6)).build();
    private final Map<String, CachedEntry> cache = new ConcurrentHashMap<>();

    public SupabaseJwtService(
        @Value("${SUPABASE_URL:}") String supabaseUrl,
        @Value("${SUPABASE_ANON_KEY:}") String supabaseAnonKey,
        ObjectMapper mapper
    ) {
        this.supabaseUrl = supabaseUrl != null ? supabaseUrl.replaceAll("/+$", "") : "";
        this.supabaseAnonKey = supabaseAnonKey != null ? supabaseAnonKey : "";
        this.mapper = mapper;
    }

    public boolean isConfigured() {
        return !supabaseUrl.isBlank() && !supabaseAnonKey.isBlank();
    }

    public Optional<VerifiedUser> verifyBearerHeader(String authHeader) {
        if (authHeader == null || !authHeader.startsWith("Bearer ")) {
            return Optional.empty();
        }
        String token = authHeader.substring(7).trim();
        if (token.isBlank() || !isConfigured()) {
            return Optional.empty();
        }

        CachedEntry cached = cache.get(token);
        if (cached != null && System.currentTimeMillis() < cached.expiresAtMs()) {
            return Optional.of(cached.user());
        }

        try {
            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(supabaseUrl + "/auth/v1/user"))
                .timeout(Duration.ofSeconds(8))
                .header("Authorization", "Bearer " + token)
                .header("apikey", supabaseAnonKey)
                .GET()
                .build();
            HttpResponse<String> resp = http.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() < 200 || resp.statusCode() >= 300) {
                return Optional.empty();
            }
            JsonNode root = mapper.readTree(resp.body());
            String uid = root.path("id").asText("");
            if (uid.isBlank()) return Optional.empty();

            String email = root.path("email").asText("");
            JsonNode meta = root.path("user_metadata");
            String fullName = meta.path("full_name").asText("");
            if (fullName.isBlank()) fullName = meta.path("name").asText("");
            if (fullName.isBlank() && !email.isBlank()) fullName = email.split("@")[0];
            if (fullName.isBlank()) fullName = "Omnitrix Hero";
            String avatar = meta.path("avatar_url").asText("");
            if (avatar.isBlank()) avatar = meta.path("picture").asText("");

            VerifiedUser user = new VerifiedUser(uid, email, fullName, avatar);
            cache.put(token, new CachedEntry(user, System.currentTimeMillis() + 5 * 60_000L));
            return Optional.of(user);
        } catch (Exception e) {
            return Optional.empty();
        }
    }
}
