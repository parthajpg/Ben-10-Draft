package com.ben10draft.config;

import com.ben10draft.websocket.AuctionWebSocketHandler;
import com.ben10draft.websocket.MatchWebSocketHandler;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;
import org.springframework.web.socket.server.standard.ServletServerContainerFactoryBean;

import java.util.Arrays;

@Configuration
@EnableWebSocket
public class WebSocketConfig implements WebSocketConfigurer {

    private final MatchWebSocketHandler handler;
    private final AuctionWebSocketHandler auctionHandler;

    @Value("${app.cors.allowed-origins}")
    private String allowedOrigins;

    public WebSocketConfig(MatchWebSocketHandler handler, AuctionWebSocketHandler auctionHandler) {
        this.handler = handler;
        this.auctionHandler = auctionHandler;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        String[] configured = Arrays.stream(allowedOrigins.split(","))
            .map(String::trim)
            .filter(s -> !s.isEmpty())
            .toArray(String[]::new);
        String[] patterns = new String[configured.length + 2];
        System.arraycopy(configured, 0, patterns, 0, configured.length);
        patterns[configured.length] = "http://localhost:*";
        patterns[configured.length + 1] = "http://127.0.0.1:*";

        registry.addHandler(handler, "/ws/match")
            .setAllowedOriginPatterns(patterns);
        registry.addHandler(auctionHandler, "/ws/auction")
            .setAllowedOriginPatterns(patterns);
    }

    @Bean
    public ServletServerContainerFactoryBean createWebSocketContainer() {
        ServletServerContainerFactoryBean container = new ServletServerContainerFactoryBean();
        container.setMaxTextMessageBufferSize(65536);
        container.setMaxBinaryMessageBufferSize(65536);
        return container;
    }
}
