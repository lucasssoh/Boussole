package io.github.lucasssoh.boussole.format.model.block;

import io.github.lucasssoh.boussole.format.diagnostic.SourcePosition;

/**
 * {@code ::project[label]{folder=…}}: files to work on in the learner's own editor, kept in
 * {@code cursus/projects/<folder>/}. {@code boussole project} copies them out for the learner.
 */
public record ProjectBlock(String label, String folder, SourcePosition position) implements Block {

    /** Where the files of every project of a track are kept, under its folder. */
    public static final String PROJECTS_DIR = "cursus/projects";
}
