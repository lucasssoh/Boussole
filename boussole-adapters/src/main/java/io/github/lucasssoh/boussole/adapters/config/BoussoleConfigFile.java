package io.github.lucasssoh.boussole.adapters.config;

import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.OptionalInt;
import java.util.OptionalLong;
import org.snakeyaml.engine.v2.api.Load;
import org.snakeyaml.engine.v2.api.LoadSettings;
import org.snakeyaml.engine.v2.exceptions.MarkedYamlEngineException;
import org.snakeyaml.engine.v2.exceptions.YamlEngineException;

/**
 * Reads {@code config.yaml}, and adds or removes a subject folder, turns network access on or off,
 * or writes the {@code assistant:} section, while keeping the rest of the file, comments included,
 * as the learner wrote it.
 */
public final class BoussoleConfigFile {

    private static final String SUBJECTS = "subjects:";
    private static final String NETWORK = "network:";
    private static final String ASSISTANT = "assistant:";

    private final Path file;
    private final Path home;

    public BoussoleConfigFile(Path file, Path home) {
        this.file = file;
        this.home = home;
    }

    public static BoussoleConfigFile forCurrentUser() {
        return new BoussoleConfigFile(BoussolePaths.forCurrentUser().configFile(), Path.of(System.getProperty("user.home")));
    }

    public Path path() {
        return file;
    }

    public BoussoleConfig read() {
        if (!Files.exists(file)) {
            return BoussoleConfig.defaults();
        }
        Object loaded = load(text());
        if (!(loaded instanceof Map<?, ?> map)) {
            return BoussoleConfig.defaults();
        }
        return new BoussoleConfig(
                Optional.ofNullable(map.get("language")).map(String::valueOf),
                map.get("port") instanceof Integer port ? port : BoussoleConfig.DEFAULT_PORT,
                map.get("subjects") instanceof List<?> folders
                        ? folders.stream().map(String::valueOf).map(this::expand).toList()
                        : List.of(),
                Boolean.TRUE.equals(map.get("free_navigation")),
                Optional.ofNullable(map.get("tracks_dir")).map(String::valueOf).map(this::expand),
                Boolean.TRUE.equals(map.get("network")),
                map.get("network_port") instanceof Integer port ? port : BoussoleConfig.DEFAULT_NETWORK_PORT,
                map.get("assistant") instanceof Map<?, ?> assistant ? assistant(assistant) : AssistantConfig.none());
    }

    private static AssistantConfig assistant(Map<?, ?> section) {
        return new AssistantConfig(
                text(section, "provider"),
                text(section, "base_url"),
                text(section, "model"),
                text(section, "strong_model"),
                section.get("daily_token_limit") instanceof Number limit ? OptionalLong.of(limit.longValue()) : OptionalLong.empty(),
                section.get("max_output_tokens") instanceof Number most ? OptionalInt.of(most.intValue()) : OptionalInt.empty());
    }

    private static Optional<String> text(Map<?, ?> section, String key) {
        return Optional.ofNullable(section.get(key)).map(String::valueOf).map(String::strip).filter(value -> !value.isEmpty());
    }

    /**
     * Writes the {@code assistant:} section, in place of the one there is, else at the end. The
     * rest of the file stays as it was; comments inside the section do not.
     */
    public void setAssistant(AssistantConfig assistant) {
        List<String> lines = Files.exists(file) ? new ArrayList<>(text().lines().toList()) : new ArrayList<>();
        List<String> section = new ArrayList<>();
        section.add(ASSISTANT);
        assistant.provider().ifPresent(value -> section.add("  provider: " + quoted(value)));
        assistant.baseUrl().ifPresent(value -> section.add("  base_url: " + quoted(value)));
        assistant.model().ifPresent(value -> section.add("  model: " + quoted(value)));
        assistant.strongModel().ifPresent(value -> section.add("  strong_model: " + quoted(value)));
        assistant.dailyTokenLimit().ifPresent(value -> section.add("  daily_token_limit: " + value));
        assistant.maxOutputTokens().ifPresent(value -> section.add("  max_output_tokens: " + value));
        int key = -1;
        for (int index = 0; index < lines.size(); index++) {
            if (lines.get(index).startsWith(ASSISTANT)) {
                key = index;
            }
        }
        if (key < 0) {
            lines.addAll(section);
        } else {
            int last = key;
            while (last + 1 < lines.size() && (lines.get(last + 1).isBlank() || Character.isWhitespace(lines.get(last + 1).charAt(0)))) {
                last++;
            }
            while (last > key && lines.get(last).isBlank()) {
                last--;
            }
            lines.subList(key, last + 1).clear();
            lines.addAll(key, section);
        }
        write(String.join("\n", lines) + "\n");
    }

    private static String quoted(String value) {
        return "\"" + value.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
    }

    /** Adds the folder to the subjects, unless it is there already. Says whether it was added. */
    public boolean addSubject(Path folder) {
        Path absolute = folder.toAbsolutePath().normalize();
        if (read().subjects().contains(absolute)) {
            return false;
        }
        String item = "  - " + shortened(absolute);
        List<String> lines = Files.exists(file) ? new ArrayList<>(text().lines().toList()) : new ArrayList<>();
        int key = indexOfSubjectsKey(lines);
        if (key < 0) {
            lines.add(SUBJECTS);
            lines.add(item);
        } else {
            lines.set(key, SUBJECTS);
            int last = key;
            while (last + 1 < lines.size() && isListItemOrBlank(lines.get(last + 1))) {
                last++;
            }
            while (last > key && lines.get(last).isBlank()) {
                last--;
            }
            lines.add(last + 1, item);
        }
        write(String.join("\n", lines) + "\n");
        return true;
    }

    /** Takes the folder out of the subjects; its files stay. Says whether it was there. */
    public boolean removeSubject(Path folder) {
        Path absolute = folder.toAbsolutePath().normalize();
        List<String> lines = Files.exists(file) ? new ArrayList<>(text().lines().toList()) : new ArrayList<>();
        int key = indexOfSubjectsKey(lines);
        if (key < 0) {
            return false;
        }
        for (int index = key + 1; index < lines.size() && isListItemOrBlank(lines.get(index)); index++) {
            String item = lines.get(index).strip();
            if (!item.isEmpty() && expand(unquoted(item.substring(2).strip())).equals(absolute)) {
                lines.remove(index);
                write(String.join("\n", lines) + "\n");
                return true;
            }
        }
        return false;
    }

    /** Sets {@code network}, in place when the key is written, else at the end. */
    public void setNetwork(boolean on) {
        List<String> lines = Files.exists(file) ? new ArrayList<>(text().lines().toList()) : new ArrayList<>();
        String line = NETWORK + " " + on;
        int key = -1;
        for (int index = 0; index < lines.size(); index++) {
            if (lines.get(index).startsWith(NETWORK)) {
                key = index;
            }
        }
        if (key < 0) {
            lines.add(line);
        } else {
            String comment = lines.get(key).contains(" #") ? lines.get(key).substring(lines.get(key).indexOf(" #")) : "";
            lines.set(key, line + comment);
        }
        write(String.join("\n", lines) + "\n");
    }

    private static String unquoted(String value) {
        return value.length() > 1 && (value.startsWith("\"") && value.endsWith("\"") || value.startsWith("'") && value.endsWith("'"))
                ? value.substring(1, value.length() - 1)
                : value;
    }

    private static int indexOfSubjectsKey(List<String> lines) {
        for (int index = 0; index < lines.size(); index++) {
            if (lines.get(index).startsWith(SUBJECTS)) {
                return index;
            }
        }
        return -1;
    }

    private static boolean isListItemOrBlank(String line) {
        return line.isBlank() || line.stripLeading().startsWith("- ") && Character.isWhitespace(line.charAt(0));
    }

    private Path expand(String folder) {
        return (folder.equals("~") || folder.startsWith("~/") ? home.resolve(folder.substring(Math.min(2, folder.length()))) : Path.of(folder))
                .toAbsolutePath()
                .normalize();
    }

    private String shortened(Path folder) {
        return folder.startsWith(home) && !folder.equals(home) ? "~/" + home.relativize(folder) : folder.toString();
    }

    private Object load(String text) {
        try {
            return new Load(LoadSettings.builder().build()).loadFromString(text);
        } catch (MarkedYamlEngineException e) {
            String line = e.getProblemMark().map(mark -> ", line " + (mark.getLine() + 1)).orElse("");
            throw new InvalidConfigException(file + line + ": " + e.getProblem(), e);
        } catch (YamlEngineException e) {
            throw new InvalidConfigException(file + ": " + e.getMessage().lines().findFirst().orElse("not valid YAML"), e);
        }
    }

    private String text() {
        try {
            return Files.readString(file);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private void write(String text) {
        try {
            Files.createDirectories(file.getParent());
            Files.writeString(file, text);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }
}
