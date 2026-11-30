package org.corga;

import org.corga.config.CorgaProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.EnableConfigurationProperties;

@SpringBootApplication
@EnableConfigurationProperties(CorgaProperties.class)
public class CorgaApplication {
    public static void main(String[] args) {
        SpringApplication.run(CorgaApplication.class, args);
    }
}
