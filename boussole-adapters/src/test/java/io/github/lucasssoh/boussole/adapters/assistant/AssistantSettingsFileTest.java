package io.github.lucasssoh.boussole.adapters.assistant;

import static org.assertj.core.api.Assertions.assertThat;

import io.github.lucasssoh.boussole.core.learn.assistant.AssistantPreset;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantSettings;
import io.github.lucasssoh.boussole.core.learn.assistant.AssistantSettingsChange;
import java.nio.file.FileSystems;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.attribute.PosixFilePermissions;
import java.util.Optional;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

class AssistantSettingsFileTest {

    @TempDir
    Path folder;

    private Path config() {
        return folder.resolve("boussole/config.yaml");
    }

    private AssistantSettingsFile settings() {
        return AssistantSettingsFile.beside(config(), Optional.empty());
    }

    @Test
    void without_a_section_no_model_is_set() {
        AssistantSettings read = settings().read();

        assertThat(read).isEqualTo(new AssistantSettings("opencode-zen", Optional.of("https://opencode.ai/zen/v1"), Optional.empty(),
                Optional.empty(), 100_000, 1200, false, true));
        assertThat(read.configured()).isFalse();
        assertThat(settings().presets()).extracting(AssistantPreset::id)
                .containsExactly("openrouter", "opencode-zen", "ollama", "lmstudio", "custom");
    }

    @Test
    void reads_the_section_of_config_yaml() throws Exception {
        Files.createDirectories(config().getParent());
        Files.writeString(config(), """
                port: 7420
                assistant:
                  provider: ollama
                  model: "qwen3:8b"
                  strong_model: qwen3:32b
                  daily_token_limit: 50000
                  max_output_tokens: 800
                """);

        AssistantSettings read = settings().read();

        assertThat(read).isEqualTo(new AssistantSettings("ollama", Optional.of("http://localhost:11434/v1"), Optional.of("qwen3:8b"),
                Optional.of("qwen3:32b"), 50_000, 800, false, false));
        assertThat(read.configured()).isTrue();
        assertThat(settings().endpoint()).isEqualTo(new AssistantEndpoint("http://localhost:11434/v1", Optional.empty()));
    }

    @Test
    void writes_its_section_only_and_the_key_in_a_file_of_its_own() throws Exception {
        Files.createDirectories(config().getParent());
        Files.writeString(config(), """
                # my settings
                port: 7420
                assistant:
                  provider: ollama
                  max_output_tokens: 800
                subjects:
                  - ~/courses/oc
                """);

        settings().save(new AssistantSettingsChange("custom", Optional.of("http://localhost:8080/v1"), Optional.of("my-model"),
                Optional.empty(), 20_000, Optional.of("sk-secret")));

        assertThat(Files.readString(config())).isEqualTo("""
                # my settings
                port: 7420
                assistant:
                  provider: "custom"
                  base_url: "http://localhost:8080/v1"
                  model: "my-model"
                  daily_token_limit: 20000
                  max_output_tokens: 800
                subjects:
                  - ~/courses/oc
                """).doesNotContain("sk-secret");
        Path key = config().resolveSibling("assistant-key");
        assertThat(Files.readString(key).strip()).isEqualTo("sk-secret");
        if (FileSystems.getDefault().supportedFileAttributeViews().contains("posix")) {
            assertThat(PosixFilePermissions.toString(Files.getPosixFilePermissions(key))).isEqualTo("rw-------");
        }
        assertThat(settings().read().hasKey()).isTrue();
        assertThat(settings().endpoint()).isEqualTo(new AssistantEndpoint("http://localhost:8080/v1", Optional.of("sk-secret")));
    }

    @Test
    void a_key_is_kept_unless_removed_and_the_environment_wins() throws Exception {
        settings().save(new AssistantSettingsChange("openrouter", Optional.of("https://openrouter.ai/api/v1"), Optional.of("m"),
                Optional.empty(), 1000, Optional.of("sk-file")));
        settings().save(new AssistantSettingsChange("openrouter", Optional.empty(), Optional.of("n"), Optional.empty(), 1000,
                Optional.empty()));

        assertThat(Files.readString(config())).doesNotContain("base_url");
        assertThat(settings().read().configured()).isTrue();
        assertThat(AssistantSettingsFile.beside(config(), Optional.of("sk-env")).endpoint().key()).contains("sk-env");

        settings().save(new AssistantSettingsChange("openrouter", Optional.empty(), Optional.of("n"), Optional.empty(), 1000,
                Optional.of("")));

        assertThat(config().resolveSibling("assistant-key")).doesNotExist();
        assertThat(settings().read().configured()).isFalse();
        assertThat(AssistantSettingsFile.beside(config(), Optional.of("sk-env")).read().configured()).isTrue();
    }
}
