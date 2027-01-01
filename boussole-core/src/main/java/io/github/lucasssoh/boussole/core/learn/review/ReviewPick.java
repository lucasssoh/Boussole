package io.github.lucasssoh.boussole.core.learn.review;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Queue;

/**
 * The questions of a series among those due. Half of them came back before, so that a question
 * already found again is not forgotten; the other half never did, so that the backlog goes down.
 * One half gives its places to the other when it runs short. In each, the tracks take turns: the
 * longest due first among those seen, the last missed first among the others.
 */
final class ReviewPick {

    private static final Comparator<ReviewCard> LONGEST_DUE = Comparator.comparing(ReviewCard::due);
    private static final Comparator<ReviewCard> LAST_MISSED = Comparator.comparing(ReviewCard::missed).reversed();

    private ReviewPick() {
    }

    /** {@code size} questions at most, in the order they are asked. */
    static List<ReviewCard> of(List<ReviewCard> due, int size) {
        Queue<ReviewCard> again = inTurns(due.stream().filter(ReviewCard::seen).sorted(LONGEST_DUE).toList());
        Queue<ReviewCard> first = inTurns(due.stream().filter(card -> !card.seen()).sorted(LAST_MISSED).toList());
        List<ReviewCard> picked = new ArrayList<>();
        int askedAgain = 0;
        while (picked.size() < size && !(again.isEmpty() && first.isEmpty())) {
            if (first.isEmpty() || (!again.isEmpty() && askedAgain <= picked.size() - askedAgain)) {
                picked.add(again.remove());
                askedAgain++;
            } else {
                picked.add(first.remove());
            }
        }
        return picked;
    }

    /** One question of each track, then the next one of each, in the order given. */
    private static Queue<ReviewCard> inTurns(List<ReviewCard> cards) {
        Map<String, Queue<ReviewCard>> tracks = new LinkedHashMap<>();
        cards.forEach(card -> tracks.computeIfAbsent(card.question().subject(), unused -> new ArrayDeque<>()).add(card));
        Queue<ReviewCard> turns = new ArrayDeque<>();
        while (turns.size() < cards.size()) {
            tracks.values().stream().filter(track -> !track.isEmpty()).forEach(track -> turns.add(track.remove()));
        }
        return turns;
    }
}
