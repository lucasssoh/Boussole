package io.github.lucasssoh.boussole.adapters.assistant;

import io.github.lucasssoh.boussole.adapters.config.AssistantConfig;
import io.github.lucasssoh.boussole.adapters.config.BoussoleConfigFile;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantNotConfiguredException;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantPreset;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantSettings;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantSettingsChange;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantSettingsRepository;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.FileSystems;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.Arrays;
import java.util.List;
import java.util.Optional;
import java.util.OptionalLong;

/**
 * The settings of the Aside: the {@code assistant:} section of {@code config.yaml}, which the
 * interface rewrites when the learner changes them, and the key, never in {@code config.yaml}: the
 * variable {@code BOUSSOLE_ASSISTANT_KEY} when it is set, else the file {@code assistant-key}
 * beside {@code config.yaml}, readable by its owner only.
 */
public final class AssistantSettingsFile implements AssistantSettingsRepository {

    public static final String KEY_VARIABLE = "BOUSSOLE_ASSISTANT_KEY";
    public static final String KEY_FILE = "assistant-key";

    private final BoussoleConfigFile config;
    private final Path keyFile;
    private final Optional<String> environmentKey;

    public AssistantSettingsFile(BoussoleConfigFile config, Path keyFile, Optional<String> environmentKey) {
        this.config = config;
        this.keyFile = keyFile;
        this.environmentKey = environmentKey.map(String::strip).filter(key -> !key.isEmpty());
    }

    public static AssistantSettingsFile forCurrentUser() {
        BoussoleConfigFile config = BoussoleConfigFile.forCurrentUser();
        return new AssistantSettingsFile(config, config.path().resolveSibling(KEY_FILE), Optional.ofNullable(System.getenv(KEY_VARIABLE)));
    }

    /** The settings kept beside {@code configFile}, with the key of the environment given, if any. */
    public static AssistantSettingsFile beside(Path configFile, Optional<String> environmentKey) {
        return new AssistantSettingsFile(new BoussoleConfigFile(configFile, configFile.toAbsolutePath().getParent()),
                configFile.resolveSibling(KEY_FILE), environmentKey);
    }

    @Override
    public AssistantSettings read() {
        AssistantConfig section = config.read().assistant();
        AssistantProvider provider = provider(section);
        return new AssistantSettings(
                provider.id(),
                section.baseUrl().or(provider::baseUrl),
                section.model(),
                section.strongModel(),
                section.dailyTokenLimit().orElse(AssistantSettings.DEFAULT_DAILY_LIMIT),
                section.maxOutputTokens().orElse(AssistantSettings.DEFAULT_MAX_OUTPUT_TOKENS),
                key().isPresent(),
                provider.needsKey());
    }

    /** A provider {@code config.yaml} names that Boussole does not know is reached at its {@code base_url}, as {@code custom}. */
    private static AssistantProvider provider(AssistantConfig section) {
        return section.provider()
                .map(id -> AssistantProvider.of(id).orElse(AssistantProvider.CUSTOM))
                .orElse(AssistantProvider.DEFAULT);
    }

    @Override
    public void save(AssistantSettingsChange change) {
        AssistantProvider provider = AssistantProvider.of(change.provider())
                .orElseThrow(() -> new IllegalArgumentException("no provider " + change.provider()));
        Optional<String> baseUrl = filled(change.baseUrl()).filter(url -> !provider.baseUrl().equals(Optional.of(url)));
        config.setAssistant(new AssistantConfig(Optional.of(provider.id()), baseUrl, filled(change.model()), filled(change.strongModel()),
                OptionalLong.of(change.dailyLimit()), config.read().assistant().maxOutputTokens()));
        change.apiKey().map(String::strip).ifPresent(key -> {
            if (key.isEmpty()) {
                removeKey();
            } else {
                writeKey(key);
            }
        });
    }

    @Override
    public List<AssistantPreset> presets() {
        return Arrays.stream(AssistantProvider.values()).map(AssistantProvider::preset).toList();
    }

    /** Where to send the requests of the Aside, read again each time, so that a change of settings applies at once. */
    public AssistantEndpoint endpoint() {
        return new AssistantEndpoint(read().baseUrl().orElseThrow(AssistantNotConfiguredException::new), key());
    }

    private Optional<String> key() {
        if (environmentKey.isPresent()) {
            return environmentKey;
        }
        try {
            return Files.exists(keyFile) ? Optional.of(Files.readString(keyFile).strip()).filter(key -> !key.isEmpty()) : Optional.empty();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /** Written to a file readable by its owner only from the start, then moved in place: never a moment readable by others. */
    private void writeKey(String key) {
        try {
            Path folder = keyFile.toAbsolutePath().getParent();
            Files.createDirectories(folder);
            Path written = folder.resolve("." + KEY_FILE + ".new");
            Files.deleteIfExists(written);
            if (FileSystems.getDefault().supportedFileAttributeViews().contains("posix")) {
                Files.createFile(written, PosixFilePermissions.asFileAttribute(PosixFilePermissions.fromString("rw-------")));
            } else {
                Files.createFile(written);
            }
            Files.writeString(written, key + "\n");
            Files.move(written, keyFile, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private void removeKey() {
        try {
            Files.deleteIfExists(keyFile);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static Optional<String> filled(Optional<String> value) {
        return value.map(String::strip).filter(text -> !text.isEmpty());
    }
}
