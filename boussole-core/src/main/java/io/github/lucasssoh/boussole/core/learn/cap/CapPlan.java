package io.github.lucasssoh.boussole.core.learn.cap;

import java.util.List;
import java.util.Map;

/** What the planner made: the days, and for each track the sessions left for later. */
record CapPlan(List<CapDay> days, Map<String, List<CapSession>> later) {

    CapPlan {
        days = List.copyOf(days);
        later = Map.copyOf(later);
    }
}
