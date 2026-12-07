package io.github.lucasssoh.boussole.core.learn.assistant;

import io.github.lucasssoh.boussole.format.model.SessionContent;
import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.ExampleBlock;
import io.github.lucasssoh.boussole.format.model.block.ExerciseBlock;
import io.github.lucasssoh.boussole.format.model.block.ExerciseRefBlock;
import io.github.lucasssoh.boussole.format.model.block.McqBlock;
import io.github.lucasssoh.boussole.format.model.block.ProseBlock;
import io.github.lucasssoh.boussole.format.model.part.CheckpointPart;
import io.github.lucasssoh.boussole.format.model.part.NotionPart;
import io.github.lucasssoh.boussole.format.model.part.Part;
import io.github.lucasssoh.boussole.format.model.part.PracticePart;
import io.github.lucasssoh.boussole.format.model.part.TextPart;
import io.github.lucasssoh.boussole.format.model.part.WarmupPart;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;

/**
 * The steps of a session, cut as the player cuts them ({@code sessionPlan} of
 * {@code web/src/app/learn/session-screens.ts}), so that the step the interface names by its index
 * is the one the learner sees: the goal first (index 0), then within each part the explanation,
 * the worked example and each question on a step of their own, a short text before a question or
 * an example going with it, then the end. Text outside any part opens the next part.
 */
final class SessionScreens {

    /** Text shorter than this, just before a question or an example, is its lead rather than a step of its own. */
    static final int LEAD_LENGTH = 320;

    enum Kind {
        START, EXPLANATION, EXAMPLE, QUESTION, END
    }

    /** One step: its kind, the part it belongs to (empty for the first and the last), its blocks and its question. */
    record Screen(Kind kind, String part, List<Block> blocks, Optional<Block> question) {
    }

    private SessionScreens() {
    }

    /** {@code referenced}: the questions the session asks again with {@code ::ref}, by ID. */
    static List<Screen> of(SessionContent content, Map<String, Block> referenced) {
        List<Screen> screens = new ArrayList<>();
        screens.add(new Screen(Kind.START, "", List.of(), Optional.empty()));
        for (Merged part : merged(content.parts())) {
            screens.addAll(screensOf(part, referenced));
        }
        screens.add(new Screen(Kind.END, "", List.of(), Optional.empty()));
        return List.copyOf(screens);
    }

    private record Merged(String name, List<Block> blocks) {
    }

    private static List<Merged> merged(List<Part> parts) {
        List<Merged> merged = new ArrayList<>();
        List<Block> pending = new ArrayList<>();
        for (Part part : parts) {
            if (part.blocks().isEmpty()) {
                continue;
            }
            if (part instanceof TextPart) {
                pending.addAll(part.blocks());
            } else {
                List<Block> blocks = new ArrayList<>(pending);
                blocks.addAll(part.blocks());
                merged.add(new Merged(name(part), blocks));
                pending = new ArrayList<>();
            }
        }
        if (!pending.isEmpty()) {
            if (merged.isEmpty()) {
                merged.add(new Merged("introduction", pending));
            } else {
                Merged last = merged.removeLast();
                List<Block> blocks = new ArrayList<>(last.blocks());
                blocks.addAll(pending);
                merged.add(new Merged(last.name(), blocks));
            }
        }
        return merged;
    }

    private static String name(Part part) {
        return switch (part) {
            case TextPart _ -> "introduction";
            case WarmupPart _ -> "warm-up";
            case NotionPart notion -> "notion « " + notion.title() + " »";
            case CheckpointPart _ -> "checkpoint";
            case PracticePart _ -> "practice";
        };
    }

    private static List<Screen> screensOf(Merged part, Map<String, Block> referenced) {
        List<Screen> screens = new ArrayList<>();
        List<Block> text = new ArrayList<>();
        for (Block block : part.blocks()) {
            Optional<Block> question = question(block, referenced);
            if (question.isPresent() || block instanceof ExampleBlock) {
                List<Block> blocks = new ArrayList<>(lead(text, screens, part.name()));
                blocks.add(block);
                screens.add(new Screen(question.isPresent() ? Kind.QUESTION : Kind.EXAMPLE, part.name(), List.copyOf(blocks), question));
                text.clear();
            } else {
                text.add(block);
            }
        }
        if (!text.isEmpty()) {
            screens.add(new Screen(Kind.EXPLANATION, part.name(), List.copyOf(text), Optional.empty()));
        }
        return screens;
    }

    /** The text before a question or an example: its lead when short, else a step of its own. */
    private static List<Block> lead(List<Block> text, List<Screen> screens, String part) {
        if (isShortLead(text)) {
            return List.copyOf(text);
        }
        screens.add(new Screen(Kind.EXPLANATION, part, List.copyOf(text), Optional.empty()));
        return List.of();
    }

    private static boolean isShortLead(List<Block> blocks) {
        return blocks.stream().allMatch(ProseBlock.class::isInstance)
                && blocks.stream().mapToInt(block -> ((ProseBlock) block).markdown().length()).sum() < LEAD_LENGTH;
    }

    private static Optional<Block> question(Block block, Map<String, Block> referenced) {
        return switch (block) {
            case McqBlock mcq -> Optional.of(mcq);
            case ExerciseBlock exercise -> Optional.of(exercise);
            case ExerciseRefBlock ref -> Optional.ofNullable(referenced.get(ref.id()))
                    .filter(found -> found instanceof McqBlock || found instanceof ExerciseBlock);
            default -> Optional.empty();
        };
    }
}
