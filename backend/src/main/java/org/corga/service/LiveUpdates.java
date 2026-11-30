package org.corga.service;

import java.io.IOException;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import jakarta.annotation.PreDestroy;

@Service
public class LiveUpdates {

    private static final Logger log = LoggerFactory.getLogger(LiveUpdates.class);
    private final Set<SseEmitter> clients = ConcurrentHashMap.newKeySet();

    public SseEmitter subscribe() {
        var client = new SseEmitter(0L);
        clients.add(client);
        client.onCompletion(() -> clients.remove(client));
        client.onTimeout(() -> {
            clients.remove(client);
            client.complete();
        });
        client.onError(error -> clients.remove(client));
        send(client, SseEmitter.event().comment("connected"));
        return client;
    }

    public void changed(String resource) {
        for (var client : clients) {
            send(client, SseEmitter.event().data(resource));
        }
    }

    @Scheduled(fixedRate = 25_000)
    public void heartbeat() {
        for (var client : clients) {
            send(client, SseEmitter.event().comment("keep-alive"));
        }
    }

    private void send(SseEmitter client, SseEmitter.SseEventBuilder event) {
        try {
            client.send(event);
        } catch (IOException | IllegalStateException e) {
            clients.remove(client);
            log.debug("Removing disconnected live-update client", e);
            client.complete();
        }
    }

    @PreDestroy
    public void close() {
        clients.forEach(SseEmitter::complete);
        clients.clear();
    }
}
