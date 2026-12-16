package com.ben10draft;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class Ben10DraftApplication {
    public static void main(String[] args) {
        SpringApplication.run(Ben10DraftApplication.class, args);
    }
}
