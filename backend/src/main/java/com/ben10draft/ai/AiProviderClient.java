package com.ben10draft.ai;

public interface AiProviderClient {
    String providerName();
    boolean isConfigured();
    String generateJsonVerdict(String model, String systemPrompt, String userPrompt) throws Exception;
}
