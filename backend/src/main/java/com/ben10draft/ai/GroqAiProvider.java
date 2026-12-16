package com.ben10draft.ai;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;

@Component
public class GroqAiProvider implements AiProviderClient {

    private final String apiKey;
    private final ObjectMapper mapper;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();

    public GroqAiProvider(
        @Value("${GROQ_API_KEY:}") String apiKey,
        ObjectMapper mapper
    ) {
        this.apiKey = apiKey;
        this.mapper = mapper;
    }

    @Override
    public String providerName() {
        return "GROQ";
    }

    @Override
    public boolean isConfigured() {
        return apiKey != null && !apiKey.isBlank();
    }

    @Override
    public String generateJsonVerdict(String model, String systemPrompt, String userPrompt) throws Exception {
        String targetModel = (model == null || model.isBlank()) ? "openai/gpt-oss-120b" : model;
        Map<String, Object> body = Map.of(
            "model", targetModel,
            "temperature", 0.2,
            "response_format", Map.of("type", "json_object"),
            "messages", List.of(
                Map.of("role", "system", "content", systemPrompt),
                Map.of("role", "user", "content", userPrompt)
            )
        );

        HttpRequest req = HttpRequest.newBuilder()
            .uri(URI.create("https://api.groq.com/openai/v1/chat/completions"))
            .timeout(Duration.ofSeconds(20))
            .header("Content-Type", "application/json")
            .header("Authorization", "Bearer " + apiKey)
            .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body)))
            .build();

        HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
        if (res.statusCode() < 200 || res.statusCode() >= 300) {
            throw new IllegalStateException("Groq HTTP " + res.statusCode());
        }
        JsonNode root = mapper.readTree(res.body());
        return root.path("choices").path(0).path("message").path("content").asText();
    }
}
