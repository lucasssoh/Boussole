package io.github.lucasssoh.boussole.core.learn.cap;

/** Sets the free time of each day of the week. */
public final class ChangeCapWeek {

    private final CapRepository cap;

    public ChangeCapWeek(CapRepository cap) {
        this.cap = cap;
    }

    public void change(CapWeek week) {
        cap.saveWeek(week);
    }
}
