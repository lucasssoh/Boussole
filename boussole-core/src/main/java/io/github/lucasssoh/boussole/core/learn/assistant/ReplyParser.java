package io.github.lucasssoh.boussole.core.learn.assistant;

import io.github.lucasssoh.boussole.format.diagnostic.Diagnostic;
import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCollector;
import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.CalloutBlock;
import io.github.lucasssoh.boussole.format.model.block.ExampleBlock;
import io.github.lucasssoh.boussole.format.model.block.GraphBlock;
import io.github.lucasssoh.boussole.format.model.block.McqBlock;
import io.github.lucasssoh.boussole.format.model.block.McqChoice;
import io.github.lucasssoh.boussole.format.model.block.PlaneBlock;
import io.github.lucasssoh.boussole.format.model.block.ProseBlock;
import io.github.lucasssoh.boussole.format.model.block.WalkthroughBlock;
import io.github.lucasssoh.boussole.format.model.block.WalkthroughStage;
import io.github.lucasssoh.boussole.format.model.part.NotionPart;
import io.github.lucasssoh.boussole.format.model.part.Part;
import io.github.lucasssoh.boussole.format.model.part.TextPart;
import io.github.lucasssoh.boussole.format.parse.SessionBodyParser;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import java.util.stream.Collectors;
import java.util.stream.IntStream;

/**
 * Reads what the model wrote with the parser of the course format, and keeps it to what an answer
 * of the Aside may hold: text (maths, code and marks included), walkthroughs, graphs, planes, and at most one practice
 * question, an MCQ. Each problem is said the way the parser says it, with what to write instead,
 * so that the model can correct it.
 */
final class ReplyParser {

    static final String FILE = "answer";

    private ReplyParser() {
    }

    record ParsedReply(List<Block> blocks, Optional<PracticeQuestion> practice, List<String> problems) {

        boolean valid() {
            return problems.isEmpty();
        }
    }

    static ParsedReply parse(String text) {
        DiagnosticCollector diagnostics = new DiagnosticCollector();
        List<Part> parts = SessionBodyParser.parse(unwrapped(text).lines().toList(), 1, FILE, diagnostics);
        List<String> problems = new ArrayList<>(diagnostics.list().stream()
                .filter(Diagnostic::isError)
                .map(diagnostic -> "line " + diagnostic.position().line() + ": " + diagnostic.message())
                .toList());
        List<Block> blocks = new ArrayList<>();
        List<McqBlock> practices = new ArrayList<>();
        for (Part part : parts) {
            if (part instanceof NotionPart notion) {
                problems.add("`## " + notion.title() + "`: no heading in an answer, write the line in **bold** instead");
            } else if (!(part instanceof TextPart)) {
                problems.add("no `warmup`, `checkpoint` or `practice` section in an answer: write text, and the practice question as one `mcq`");
            }
            for (Block block : part.blocks()) {
                if (block instanceof McqBlock mcq) {
                    practices.add(mcq);
                } else {
                    check(block, problems);
                    blocks.add(block);
                }
            }
        }
        if (practices.size() > 1) {
            problems.add("at most one practice question in an answer: keep the best one");
        }
        mathsInCode(unwrapped(text), problems);
        blankMarks(unwrapped(text), problems);
        Optional<PracticeQuestion> practice = practices.stream().findFirst().flatMap(mcq -> practice(mcq, problems));
        return new ParsedReply(List.copyOf(blocks), practice, List.copyOf(problems));
    }

    /** A model sometimes puts its whole answer in a fenced block: what is inside is the answer. */
    /** Inline code holding maths ($ or a command like \hat): shown as typed, never as maths. */
    private static final java.util.regex.Pattern MATHS_IN_CODE = java.util.regex.Pattern.compile("`[^`\n]*(\\$|\\\\[A-Za-z]{2,})[^`\n]*`");

    /** A blank written as the course file marks it (`[[4]]`): the learner sees an empty field, never this mark. */
    private static final java.util.regex.Pattern BLANK_MARK = java.util.regex.Pattern.compile("\\[\\[(\\d+)\\]\\]");

    private static void blankMarks(String text, List<String> problems) {
        List<String> lines = text.lines().toList();
        boolean fenced = false;
        for (int at = 0; at < lines.size(); at++) {
            String line = lines.get(at);
            if (line.strip().startsWith("```")) {
                fenced = !fenced;
                continue;
            }
            java.util.regex.Matcher found = BLANK_MARK.matcher(line);
            if (!fenced && found.find()) {
                problems.add("line " + (at + 1) + ": " + found.group() + " is how the course file marks a blank, never what the learner sees: "
                        + "write « le trou " + found.group(1) + " » (« blank " + found.group(1) + " » in English) or quote the words before it");
            }
        }
    }

    private static void mathsInCode(String text, List<String> problems) {
        List<String> lines = text.lines().toList();
        boolean fenced = false;
        for (int at = 0; at < lines.size(); at++) {
            String line = lines.get(at);
            if (line.strip().startsWith("```")) {
                fenced = !fenced;
                continue;
            }
            java.util.regex.Matcher found = MATHS_IN_CODE.matcher(line);
            if (!fenced && found.find()) {
                problems.add("line " + (at + 1) + ": " + found.group() + " is maths inside backticks, shown as typed: write it between dollars, without backticks");
            }
        }
    }

    private static String unwrapped(String text) {
        String stripped = text.strip();
        List<String> lines = stripped.lines().toList();
        if (lines.size() >= 2 && lines.getFirst().matches("```\\s*(markdown|md|boussole)?\\s*") && lines.getLast().strip().equals("```")) {
            return String.join("\n", lines.subList(1, lines.size() - 1));
        }
        return stripped;
    }

    private static void check(Block block, List<String> problems) {
        switch (block) {
            case ProseBlock prose -> prose.inlines().stream().findFirst().ifPresent(inline ->
                    problems.add("line " + prose.position().line() + ": no `:term`, `:pdf` or `:link` in an answer, write the words alone"));
            case WalkthroughBlock walkthrough -> walkthrough.stages().stream()
                    .map(WalkthroughStage::content)
                    .flatMap(List::stream)
                    .forEach(inner -> {
                        if (inner instanceof ProseBlock || inner instanceof GraphBlock || inner instanceof PlaneBlock) {
                            check(inner, problems);
                        } else {
                            problems.add(refused(inner) + " inside a `stage`: write it as text, maths, code or a figure");
                        }
                    });
            case GraphBlock _, PlaneBlock _ -> {
                // A figure Boussole draws: what the learner asked for when they want an image.
            }
            default -> problems.add(refused(block) + ": an answer holds only text, maths, code, `walkthrough`, `graph` and `plane`; write it as text");
        }
    }

    private static String refused(Block block) {
        String name = switch (block) {
            case ExampleBlock _ -> "example";
            case CalloutBlock callout -> callout.kind().name().toLowerCase(Locale.ROOT);
            default -> block.getClass().getSimpleName().replace("Block", "").toLowerCase(Locale.ROOT);
        };
        return "line " + block.position().line() + ": `" + name + "`";
    }

    private static Optional<PracticeQuestion> practice(McqBlock mcq, List<String> problems) {
        int line = mcq.position().line();
        List<Integer> correct = IntStream.range(0, mcq.choices().size()).filter(index -> mcq.choices().get(index).correct()).boxed().toList();
        if (mcq.choices().size() < 2) {
            problems.add("line " + line + ": the practice question needs at least two choices, `- [ ] …` and `- [x] …`");
        }
        if (correct.isEmpty()) {
            problems.add("line " + line + ": the practice question needs its right choice ticked, `- [x] …`");
        }
        if (mcq.solution().isEmpty()) {
            return Optional.empty();
        }
        String explanation = markdown(mcq.solution().get().content());
        return Optional.of(new PracticeQuestion(markdown(mcq.statement()), mcq.choices().stream().map(McqChoice::text).toList(),
                correct, explanation));
    }

    private static String markdown(List<Block> blocks) {
        return blocks.stream()
                .map(block -> block instanceof ProseBlock prose ? prose.markdown() : "")
                .filter(text -> !text.isBlank())
                .collect(Collectors.joining("\n\n"));
    }
}
