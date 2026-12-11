package io.github.lucasssoh.boussole.format.parse;

import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * The roles of a code block, from its info string: {@code ```java {roles="Contexte=Porte; État=Etat"}}.
 * Each role names the identifiers that play it; the interface gives each role a colour, in order.
 * The info string itself goes to the interface as written: this only checks it.
 */
record CodeRoles(Map<String, String> roleOfIdentifier) {

    /** The colours the interface has for roles. */
    static final int COLOURS = 6;

    private static final Pattern OPTIONS = Pattern.compile("\\{([^}]*)}");
    private static final Pattern ROLES = Pattern.compile("(?<![\\w-])roles\\s*=\\s*(?:\"([^\"]*)\"|'([^']*)')?");
    private static final Pattern IDENTIFIER = Pattern.compile("[\\p{L}_$][\\p{L}\\p{N}_$]*");
    private static final String EXAMPLE = "`roles=\"Contexte=Porte; État=Etat; État concret=Ouverte, Fermee\"`";

    /** Thrown when the roles cannot be read, with what to write instead. */
    static final class Malformed extends Exception {
        Malformed(String message) {
            super(message);
        }
    }

    /** The roles of the info string, or nothing when it gives none. */
    static Optional<CodeRoles> read(String info) throws Malformed {
        Matcher options = OPTIONS.matcher(info);
        if (!options.find()) {
            return Optional.empty();
        }
        Matcher roles = ROLES.matcher(options.group(1));
        if (!roles.find()) {
            return Optional.empty();
        }
        String value = roles.group(1) != null ? roles.group(1) : roles.group(2);
        if (value == null) {
            throw new Malformed("code block: put the roles between double quotes, " + EXAMPLE);
        }
        Map<String, String> found = new LinkedHashMap<>();
        List<String> names = new ArrayList<>();
        for (String group : value.split(";")) {
            if (group.isBlank()) {
                continue;
            }
            int equals = group.indexOf('=');
            String name = equals < 0 ? group.strip() : group.substring(0, equals).strip();
            if (equals < 0 || group.substring(equals + 1).isBlank()) {
                throw new Malformed("code block: the role `" + name + "` lists no identifier; write `" + name
                        + "=Identifier, Other`, roles separated by `;`");
            }
            if (name.isEmpty()) {
                throw new Malformed("code block: `" + group.strip() + "` gives no role name; write the role first, `Contexte="
                        + group.substring(equals + 1).strip() + "`");
            }
            if (names.contains(name)) {
                throw new Malformed("code block: the role `" + name + "` is given twice; list all its identifiers once, `"
                        + name + "=Etat, Autre`");
            }
            names.add(name);
            for (String identifier : group.substring(equals + 1).split(",")) {
                String word = identifier.strip();
                if (!IDENTIFIER.matcher(word).matches()) {
                    throw new Malformed("code block: `" + word + "` in the role `" + name
                            + "` is not an identifier; list names only, separated by commas, such as `Porte, changerEtat`");
                }
                String other = found.putIfAbsent(word, name);
                if (other != null) {
                    throw new Malformed("code block: `" + word + "` is in two roles, `" + other + "` and `" + name
                            + "`; give each identifier one role");
                }
            }
        }
        if (names.isEmpty()) {
            throw new Malformed("code block: `roles` is empty; write each role and its identifiers, " + EXAMPLE);
        }
        if (names.size() > COLOURS) {
            throw new Malformed("code block: " + names.size() + " roles, and there are " + COLOURS
                    + " colours; keep the " + COLOURS + " roles that matter most");
        }
        return Optional.of(new CodeRoles(Collections.unmodifiableMap(found)));
    }

    /** Whether {@code identifier} is in {@code code} as a whole word. */
    static boolean appearsIn(String identifier, String code) {
        return Pattern.compile("(?<![\\p{L}\\p{N}_$])" + Pattern.quote(identifier) + "(?![\\p{L}\\p{N}_$])").matcher(code).find();
    }
}
