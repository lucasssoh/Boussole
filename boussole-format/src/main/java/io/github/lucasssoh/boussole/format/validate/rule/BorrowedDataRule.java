package io.github.lucasssoh.boussole.format.validate.rule;

import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCollector;
import io.github.lucasssoh.boussole.format.diagnostic.SourcePosition;
import io.github.lucasssoh.boussole.format.model.CourseSession;
import io.github.lucasssoh.boussole.format.model.block.Block;
import io.github.lucasssoh.boussole.format.model.block.BlockWalker;
import io.github.lucasssoh.boussole.format.model.block.ExerciseBlock;
import io.github.lucasssoh.boussole.format.model.block.McqBlock;
import io.github.lucasssoh.boussole.format.model.block.ProseBlock;
import io.github.lucasssoh.boussole.format.validate.ValidationContext;
import io.github.lucasssoh.boussole.format.validate.ValidationRule;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

/**
 * P016: a question gives what it needs in its own statement. One that sends the learner to
 * another session (« l'atelier de s51 ») or to another question (« le tableau final de
 * l'exercice s24-p1 ») leaves them without the data: it sits in another session, often in a
 * solution they no longer see, and the learner does not know sessions by their IDs anyway. Only
 * IDs with a digit are looked for, which a sentence does not write by chance; formulas and code
 * are left out.
 */
public final class BorrowedDataRule implements ValidationRule {

    private static final Pattern MATH = Pattern.compile("\\$\\$.*?\\$\\$|\\$[^$]*\\$", Pattern.DOTALL);
    private static final Pattern CODE = Pattern.compile("`[^`]*`");
    private static final Pattern WITH_DIGIT = Pattern.compile(".*\\d.*");

    @Override
    public void check(ValidationContext context, DiagnosticCollector diagnostics) {
        Set<String> sessionIds = context.course().sessions().stream()
                .map(loaded -> loaded.entry().id())
                .filter(id -> WITH_DIGIT.matcher(id).matches())
                .collect(Collectors.toCollection(LinkedHashSet::new));
        Set<String> questionIds = context.course().blocks()
                .flatMap(block -> BlockWalker.walk(List.of(block)))
                .map(BorrowedDataRule::questionId)
                .filter(id -> !id.isEmpty() && WITH_DIGIT.matcher(id).matches())
                .collect(Collectors.toCollection(LinkedHashSet::new));
        for (CourseSession loaded : context.course().sessions()) {
            String session = loaded.entry().id();
            loaded.session().blocks()
                    .flatMap(block -> BlockWalker.walk(List.of(block)))
                    .forEach(block -> {
                        switch (block) {
                            case ExerciseBlock exercise -> check(exercise.id(), exercise.statement(), exercise.position(), session,
                                    sessionIds, questionIds, diagnostics);
                            case McqBlock mcq -> check(mcq.id(), mcq.statement(), mcq.position(), session,
                                    sessionIds, questionIds, diagnostics);
                            default -> {
                            }
                        }
                    });
        }
    }

    private static String questionId(Block block) {
        return switch (block) {
            case ExerciseBlock exercise -> exercise.id();
            case McqBlock mcq -> mcq.id();
            default -> "";
        };
    }

    private static void check(String id, List<Block> statement, SourcePosition position, String session,
            Set<String> sessionIds, Set<String> questionIds, DiagnosticCollector diagnostics) {
        String text = BlockWalker.walk(statement)
                .filter(ProseBlock.class::isInstance)
                .map(block -> ((ProseBlock) block).markdown())
                .map(markdown -> CODE.matcher(MATH.matcher(markdown).replaceAll(" ")).replaceAll(" "))
                .collect(Collectors.joining("\n"));
        List<String> named = new ArrayList<>();
        for (String other : questionIds) {
            if (!other.equals(id) && names(text, other)) {
                named.add(other);
            }
        }
        for (String other : sessionIds) {
            if (!other.equals(session) && names(text, other)) {
                named.add(other);
            }
        }
        if (named.isEmpty()) {
            return;
        }
        String which = named.stream().map(other -> "`" + other + "`").collect(Collectors.joining(", "));
        diagnostics.report(DiagnosticCode.P016, position, "the statement of `" + id + "` sends the learner to " + which
                + ", which they do not have in view and do not know by its ID: copy into the statement what the question"
                + " needs (the program, the table it starts from, the values) and say where it comes from in words, or keep"
                + " it in view with a :::landmark listed in `landmarks` and say « à droite »");
    }

    private static boolean names(String text, String id) {
        Matcher matcher = Pattern.compile("(?<![\\p{L}\\p{N}_-])" + Pattern.quote(id) + "(?![\\p{L}\\p{N}_-])").matcher(text);
        return matcher.find();
    }
}
