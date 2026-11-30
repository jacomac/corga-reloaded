package org.corga;

import org.corga.config.CorgaProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableConfigurationProperties(CorgaProperties.class)
@EnableScheduling
public class CorgaApplication {
    public static void main(String[] args) {
        SpringApplication.run(CorgaApplication.class, args);
    }
}
