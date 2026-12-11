package io.github.lucasssoh.boussole.format.parse;

import io.github.lucasssoh.boussole.format.diagnostic.DiagnosticCode;
import io.github.lucasssoh.boussole.format.model.SourceReference;
import io.github.lucasssoh.boussole.format.model.block.InlineDirective;
import io.github.lucasssoh.boussole.format.model.block.LinkInlineDirective;
import io.github.lucasssoh.boussole.format.model.block.PdfInlineDirective;
import io.github.lucasssoh.boussole.format.parse.directive.WebAddress;
import io.github.lucasssoh.boussole.format.model.block.ProseBlock;
import io.github.lucasssoh.boussole.format.model.block.TermInlineDirective;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Finds the inline directives {@code :term[…]}, {@code :pdf[…]}, {@code :link[…]}, {@code :mark[…]}
 * and {@code :role[…]} of a text, outside code. A mark and a role only colour their text, so they
 * are checked here and not kept. Checks too the roles of each code block ({@link CodeRoles}): a
 * {@code :role} names an identifier that a code block before it lists.
 */
final class InlineDirectiveScanner {

    private static final Pattern INLINE = Pattern.compile("(?<![\\w:]):(term|pdf|link|mark|role)\\[((?:\\$[^$]*\\$|[^\\]$]|\\$(?![^$]*\\$))*)](?:\\{([^}]*)})?");
    private static final Pattern CODE_SPAN = Pattern.compile("(`+)[^`]*?\\1");

    private final ParseContext context;
    /** The identifiers the code blocks of the session list in their roles, so far. */
    private final Set<String> roleIdentifiers = new HashSet<>();

    InlineDirectiveScanner(ParseContext context) {
        this.context = context;
    }

    ProseBlock prose(RawNode.Text text) {
        List<InlineDirective> inlines = new ArrayList<>();
        CodeFence fence = new CodeFence();
        Optional<CodeRoles> roles = Optional.empty();
        int opening = 0;
        StringBuilder code = new StringBuilder();
        for (int index = 0; index < text.lines().size(); index++) {
            String line = text.lines().get(index);
            int number = text.line() + index;
            boolean wasOpen = fence.isOpen();
            if (!fence.isCode(line)) {
                scan(withoutCodeSpans(line), number, inlines);
            } else if (!wasOpen) {
                roles = roles(line, number);
                opening = number;
                code.setLength(0);
            } else if (fence.isOpen()) {
                code.append(line).append('\n');
            } else {
                checkRoles(roles, code.toString(), opening);
                roles = Optional.empty();
            }
        }
        if (fence.isOpen()) {
            checkRoles(roles, code.toString(), opening);
        }
        return new ProseBlock(text.markdown(), List.copyOf(inlines), context.position(text.line()));
    }

    private void scan(String line, int number, List<InlineDirective> inlines) {
        Matcher matcher = INLINE.matcher(line);
        while (matcher.find()) {
            String label = matcher.group(2);
            String attributes = Optional.ofNullable(matcher.group(3)).orElse("");
            if (matcher.group(1).equals("role")) {
                context.attributes("role", attributes, Set.of(), Set.of(), number).ifPresent(found -> role(label, number));
            } else if (matcher.group(1).equals("mark")) {
                context.attributes("mark", attributes, Set.of("as"), Set.of(), number).ifPresent(found -> mark(found, number));
            } else if (matcher.group(1).equals("term")) {
                context.attributes("term", attributes, Set.of(), Set.of("id"), number)
                        .map(found -> new TermInlineDirective(label, found.text("id"), context.position(number)))
                        .ifPresent(inlines::add);
            } else if (matcher.group(1).equals("link")) {
                context.attributes("link", attributes, Set.of("url"), Set.of(), number)
                        .flatMap(found -> link(label, found, number))
                        .ifPresent(inlines::add);
            } else {
                context.attributes("pdf", attributes, Set.of("src"), Set.of("page"), number)
                        .flatMap(found -> pdf(label, found, number))
                        .ifPresent(inlines::add);
            }
        }
    }

    /** The roles the opening line of a code block gives, once checked ({@code F053}). */
    private Optional<CodeRoles> roles(String opening, int number) {
        try {
            Optional<CodeRoles> roles = CodeRoles.read(opening.strip().replaceFirst("^(`+|~+)", ""));
            roles.ifPresent(found -> roleIdentifiers.addAll(found.roleOfIdentifier().keySet()));
            return roles;
        } catch (CodeRoles.Malformed e) {
            context.report(DiagnosticCode.F053, number, e.getMessage());
            return Optional.empty();
        }
    }

    /** Each identifier a code block lists in its roles is in its code ({@code F054}). */
    private void checkRoles(Optional<CodeRoles> roles, String code, int number) {
        roles.ifPresent(found -> found.roleOfIdentifier().forEach((identifier, role) -> {
            if (!CodeRoles.appearsIn(identifier, code)) {
                context.report(DiagnosticCode.F054, number, "code block: `" + identifier + "` (role `" + role
                        + "`) is not in its code; write it as the code does, or take it out of `roles`");
            }
        }));
    }

    private void role(String label, int number) {
        if (!roleIdentifiers.contains(label.strip())) {
            context.report(DiagnosticCode.F054, number, "`:role[" + label + "]`: no code block before it lists `" + label.strip()
                    + "` in its `roles`; name an identifier of a code block above, as written in its `roles`");
        }
    }

    /** What a mark says about its text: the pivot, what leaves or is struck out, what enters or is new, where to look. */
    static final Set<String> MARKS = Set.of("pivot", "out", "in", "focus");

    private void mark(DirectiveAttributes attributes, int number) {
        String kind = attributes.text("as").orElse("");
        if (!MARKS.contains(kind)) {
            context.report(DiagnosticCode.F027, number, "`mark`: `as=" + kind + "` is not a mark; write `as=pivot` (the pivot),"
                    + " `as=out` (what leaves or is struck out), `as=in` (what enters or is new) or `as=focus` (where to look)");
        }
    }

    private Optional<InlineDirective> pdf(String label, DirectiveAttributes attributes, int number) {
        try {
            SourceReference source = new SourceReference(attributes.required("src"), attributes.positiveInteger("page"), context.position(number));
            return Optional.of(new PdfInlineDirective(label, source));
        } catch (InvalidAttributeException e) {
            context.report(DiagnosticCode.F027, number, "`pdf`: " + e.getMessage());
            return Optional.empty();
        }
    }

    private Optional<InlineDirective> link(String label, DirectiveAttributes attributes, int number) {
        try {
            return Optional.of(new LinkInlineDirective(label, WebAddress.read(attributes.required("url")), context.position(number)));
        } catch (InvalidAttributeException e) {
            context.report(DiagnosticCode.F027, number, "`link`: " + e.getMessage());
            return Optional.empty();
        }
    }

    private static String withoutCodeSpans(String line) {
        return CODE_SPAN.matcher(line).replaceAll(match -> " ".repeat(match.group().length()));
    }
}
