package io.github.lucasssoh.boussole.server.api;

/** The body of a request that failed for a reason the interface tells apart by its {@code error} code. */
public record ApiFailure(String error, String message) {
}
