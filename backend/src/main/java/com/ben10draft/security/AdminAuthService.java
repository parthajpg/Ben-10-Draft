package com.ben10draft.security;

import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Base64;

@Service
public class AdminAuthService {
    private static final Logger log = LoggerFactory.getLogger(AdminAuthService.class);

    @Value("${app.admin.username:admin}")
    private String configuredUsername;

    @Value("${app.admin.password:}")
    private String configuredPassword;

    @Value("${app.admin.secret:}")
    private String configuredSecret;

    private byte[] hmacKey;
    private String activePassword;

    @PostConstruct
    void init() {
        SecureRandom rng = new SecureRandom();
        if (configuredSecret == null || configuredSecret.isBlank()) {
            hmacKey = new byte[32];
            rng.nextBytes(hmacKey);
        } else {
            hmacKey = configuredSecret.getBytes(StandardCharsets.UTF_8);
        }

        if (configuredPassword == null || configuredPassword.isBlank()) {
            byte[] buf = new byte[12];
            rng.nextBytes(buf);
            activePassword = Base64.getUrlEncoder().withoutPadding().encodeToString(buf);
            log.info("Generated ephemeral dev admin password for user '{}': {}", configuredUsername, activePassword);
        } else {
            activePassword = configuredPassword;
        }
    }

    public String authenticate(String username, String password) {
        if (username == null || password == null) return null;
        boolean userOk = MessageDigest.isEqual(
            configuredUsername.getBytes(StandardCharsets.UTF_8),
            username.trim().getBytes(StandardCharsets.UTF_8)
        );
        boolean passOk = MessageDigest.isEqual(
            activePassword.getBytes(StandardCharsets.UTF_8),
            password.getBytes(StandardCharsets.UTF_8)
        );
        if (!userOk || !passOk) return null;

        long exp = Instant.now().plusSeconds(43200).getEpochSecond();
        String payload = Base64.getUrlEncoder().withoutPadding()
            .encodeToString((configuredUsername + "|ADMIN|" + exp).getBytes(StandardCharsets.UTF_8));
        String sig = sign(payload);
        return payload + "." + sig;
    }

    public String verifyAndGetAdmin(String token) {
        if (token == null || !token.contains(".")) return null;
        String[] parts = token.split("\\.", 2);
        String expectedSig = sign(parts[0]);
        if (!MessageDigest.isEqual(expectedSig.getBytes(StandardCharsets.UTF_8), parts[1].getBytes(StandardCharsets.UTF_8))) {
            return null;
        }
        String decoded = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8);
        String[] fields = decoded.split("\\|");
        if (fields.length != 3 || !"ADMIN".equals(fields[1])) return null;
        long exp = Long.parseLong(fields[2]);
        if (Instant.now().getEpochSecond() > exp) return null;
        return fields[0];
    }

    private String sign(String data) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(hmacKey, "HmacSHA256"));
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        } catch (Exception e) {
            throw new IllegalStateException("HMAC failure", e);
        }
    }
}
