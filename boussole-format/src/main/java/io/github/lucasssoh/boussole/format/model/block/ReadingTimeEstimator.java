package io.github.lucasssoh.boussole.format.model.block;

import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * How long a block takes at a normal pace, for the time shown beside it. Prose reads at
 * {@value #WORDS_PER_MINUTE} words a minute, and what is read slower counts on top: a formula, a
 * row of a table, a line of code or of pseudo-code, a figure. A walkthrough counts each stage, and a
 * little more at each to compare it with the one before. The {@code minutes} attribute of an
 * example or a walkthrough overrides the estimate; a question takes the time of
 * {@link QuestionTimeEstimator}. A video, a document or a web page opened beside the text counts
 * nothing: the learner may leave it.
 */
public final class ReadingTimeEstimator {

    static final double WORDS_PER_MINUTE = 200;
    static final double INLINE_FORMULA = 0.05;
    static final double FORMULA_LINE = 0.2;
    static final double TABLE_ROW = 0.15;
    static final double CODE_LINE = 0.05;
    static final double ALGORITHM_LINE = 0.1;
    static final double FIGURE = 0.3;
    static final double STAGE = 0.25;

    private static final Pattern WORD = Pattern.compile("[\\p{L}\\p{N}]+(?:['’-][\\p{L}\\p{N}]+)*");
    private static final Pattern INLINE_MATH = Pattern.compile("\\$[^$\\n]+\\$");
    private static final Pattern IMAGE = Pattern.compile("!\\[");
    /** What is not read as words: the attributes of an inline directive, and the gaps of a fill. */
    private static final Pattern NOT_WORDS = Pattern.compile("\\{[^}\\n]*}|\\[\\[\\d+]]");
    private static final Pattern TABLE_SEPARATOR = Pattern.compile("\\|?\\s*:?-{2,}:?\\s*(\\|\\s*:?-{2,}:?\\s*)*\\|?");

    private ReadingTimeEstimator() {
    }

    public static double minutes(List<Block> blocks) {
        return blocks.stream().mapToDouble(ReadingTimeEstimator::minutes).sum();
    }

    public static double minutes(Block block) {
        return switch (block) {
            case ProseBlock prose -> markdown(prose.markdown());
            case ExampleBlock example -> example.minutes().isPresent() ? example.minutes().getAsInt() : minutes(example.content());
            case WalkthroughBlock walkthrough -> walkthrough.minutes().isPresent()
                    ? walkthrough.minutes().getAsInt()
                    : walkthrough.stages().stream().mapToDouble(stage -> STAGE + minutes(stage.content())).sum();
            case RecallBlock recall -> minutes(recall.content());
            case CalloutBlock callout -> minutes(callout.content());
            case LandmarkBlock landmark -> minutes(landmark.content());
            case AlgorithmBlock algorithm -> ALGORITHM_LINE * algorithm.lines().size();
            case GraphBlock _, PlaneBlock _ -> FIGURE;
            case ExerciseBlock exercise -> QuestionTimeEstimator.minutes(exercise);
            case McqBlock mcq -> QuestionTimeEstimator.minutes(mcq);
            case VideoBlock _, PdfBlock _, LinkBlock _, ProjectBlock _, ExerciseRefBlock _ -> 0;
        };
    }

    /** Markdown read line by line: code fences, formulas set apart and tables count by the line, the rest by the word. */
    static double markdown(String markdown) {
        double minutes = 0;
        int words = 0;
        String fence = null;
        boolean figure = false;
        boolean formula = false;
        for (String line : markdown.split("\n", -1)) {
            String text = line.strip();
            if (fence != null) {
                if (text.startsWith(fence)) {
                    fence = null;
                } else if (!figure) {
                    minutes += CODE_LINE;
                }
            } else if (text.startsWith("```") || text.startsWith("~~~")) {
                fence = text.substring(0, 3);
                figure = text.substring(3).strip().startsWith("mermaid");
                minutes += figure ? FIGURE : 0;
            } else if (formula) {
                formula = !text.endsWith("$$");
                minutes += text.equals("$$") ? 0 : FORMULA_LINE;
            } else if (text.startsWith("$$")) {
                boolean oneLine = text.length() > 4 && text.endsWith("$$");
                formula = !oneLine;
                minutes += text.equals("$$") ? 0 : FORMULA_LINE;
            } else if (text.startsWith("|")) {
                minutes += TABLE_SEPARATOR.matcher(text).matches() ? 0 : TABLE_ROW;
            } else {
                minutes += FIGURE * count(IMAGE.matcher(text));
                Matcher math = INLINE_MATH.matcher(text);
                minutes += INLINE_FORMULA * count(math);
                words += count(WORD.matcher(NOT_WORDS.matcher(math.replaceAll(" ")).replaceAll(" ")));
            }
        }
        return minutes + words / WORDS_PER_MINUTE;
    }

    private static int count(Matcher matcher) {
        matcher.reset();
        int found = 0;
        while (matcher.find()) {
            found++;
        }
        return found;
    }
}
