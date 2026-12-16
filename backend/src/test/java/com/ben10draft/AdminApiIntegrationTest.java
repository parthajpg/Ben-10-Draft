package com.ben10draft;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.client.TestRestTemplate;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.http.*;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.TestPropertySource;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("dev")
@TestPropertySource(properties = {
    "app.admin.username=admin",
    "app.admin.password=test-secret-pass"
})
class AdminApiIntegrationTest {

    @Autowired
    private TestRestTemplate rest;

    @Autowired
    private ObjectMapper mapper;

    @Test
    void adminWorkflowCreateUniverseUploadAssetCreateAlienAndPublish() throws Exception {
        // 1. Unauthorized blocked
        ResponseEntity<JsonNode> unauth = rest.getForEntity("/api/admin/dashboard", JsonNode.class);
        assertEquals(HttpStatus.UNAUTHORIZED, unauth.getStatusCode());

        // 2. Login
        ResponseEntity<Map> loginRes = rest.postForEntity(
            "/api/admin/auth/login",
            Map.of("username", "admin", "password", "test-secret-pass"),
            Map.class
        );
        assertEquals(HttpStatus.OK, loginRes.getStatusCode());
        String token = (String) loginRes.getBody().get("token");
        assertNotNull(token);

        HttpHeaders auth = new HttpHeaders();
        auth.setBearerAuth(token);

        // 3. Dashboard stats
        ResponseEntity<JsonNode> dash = rest.exchange("/api/admin/dashboard", HttpMethod.GET, new HttpEntity<>(auth), JsonNode.class);
        assertEquals(HttpStatus.OK, dash.getStatusCode());
        assertTrue(dash.getBody().get("totalAliens").asInt() >= 15);

        // 4. Create unpublished universe
        HttpHeaders jsonHeaders = new HttpHeaders();
        jsonHeaders.addAll(auth);
        jsonHeaders.setContentType(MediaType.APPLICATION_JSON);
        ResponseEntity<JsonNode> uniRes = rest.exchange(
            "/api/admin/universes",
            HttpMethod.POST,
            new HttpEntity<>(Map.of(
                "id", "dimension-23",
                "name", "Dimension 23",
                "description", "Undertown and galactic adventures",
                "accentColor", "#9BCB36",
                "bgColor", "#111511",
                "enabled", true,
                "published", false
            ), jsonHeaders),
            JsonNode.class
        );
        assertEquals(HttpStatus.OK, uniRes.getStatusCode());

        // 5. Upload minimal valid PNG
        byte[] minimalPng = new byte[] {
            (byte)0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
            0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52
        };
        MultiValueMap<String, Object> body = new LinkedMultiValueMap<>();
        body.add("folder", "aliens");
        body.add("file", new ByteArrayResource(minimalPng) {
            @Override public String getFilename() { return "feedback.png"; }
        });
        HttpHeaders uploadHeaders = new HttpHeaders();
        uploadHeaders.addAll(auth);
        uploadHeaders.setContentType(MediaType.MULTIPART_FORM_DATA);
        ResponseEntity<JsonNode> upRes = rest.exchange(
            "/api/admin/assets/upload",
            HttpMethod.POST,
            new HttpEntity<>(body, uploadHeaders),
            JsonNode.class
        );
        assertEquals(HttpStatus.OK, upRes.getStatusCode());
        String uploadedPath = upRes.getBody().get("publicPath").asText();
        assertTrue(uploadedPath.startsWith("uploads/aliens/"));

        // 6. Create alien & publish universe
        ResponseEntity<JsonNode> alienRes = rest.exchange(
            "/api/admin/aliens",
            HttpMethod.POST,
            new HttpEntity<>(Map.ofEntries(
                Map.entry("id", "plug-man"),
                Map.entry("name", "Plug Man"),
                Map.entry("universeId", "dimension-23"),
                Map.entry("rarity", "EPIC"),
                Map.entry("description", "Conductoid energy absorber"),
                Map.entry("specialAbility", "Energy Redirection Blast"),
                Map.entry("strengths", "Absorbs energy"),
                Map.entry("weaknesses", "Needs energy source"),
                Map.entry("iq", 68),
                Map.entry("strength", 70),
                Map.entry("speed", 82),
                Map.entry("durability", 74),
                Map.entry("battleIq", 84),
                Map.entry("specialAbilityScore", 92),
                Map.entry("portraitPath", uploadedPath),
                Map.entry("battleArtPath", uploadedPath),
                Map.entry("active", true),
                Map.entry("published", true)
            ), jsonHeaders),
            JsonNode.class
        );
        assertEquals(HttpStatus.OK, alienRes.getStatusCode());

        ResponseEntity<JsonNode> pubRes = rest.exchange(
            "/api/admin/universes/dimension-23/publish?published=true",
            HttpMethod.POST,
            new HttpEntity<>(auth),
            JsonNode.class
        );
        assertEquals(HttpStatus.OK, pubRes.getStatusCode());
        assertTrue(pubRes.getBody().get("published").asBoolean());

        // 7. Public player APIs reflect new universe & alien
        ResponseEntity<JsonNode> pubUnis = rest.getForEntity("/api/universes", JsonNode.class);
        assertTrue(pubUnis.getBody().toString().contains("dimension-23"));
        ResponseEntity<JsonNode> pubAliens = rest.getForEntity("/api/aliens?universeId=dimension-23", JsonNode.class);
        assertEquals(1, pubAliens.getBody().size());
        assertEquals("Plug Man", pubAliens.getBody().get(0).get("name").asText());
    }
}
