package io.github.lucasssoh.boussole.core.learn;

import io.github.lucasssoh.boussole.core.learn.progress.ProgressRepository;

/** The learner gives a track another colour of the palette, kept from then on. */
public final class ChooseTrackColor {

    private final ContentRepository content;
    private final ProgressRepository progress;

    public ChooseTrackColor(ContentRepository content, ProgressRepository progress) {
        this.content = content;
        this.progress = progress;
    }

    /** {@code color}: a place in the palette, from 0. */
    public void choose(String subject, int color) {
        if (content.versions(subject).isEmpty()) {
            throw new ContentNotFoundException("No track " + subject);
        }
        if (color < 0 || color >= TrackColors.PALETTE) {
            throw new LearningRuleException("A colour of the palette is a number from 0 to " + (TrackColors.PALETTE - 1) + ".");
        }
        progress.saveTrackColor(subject, color);
    }
}
