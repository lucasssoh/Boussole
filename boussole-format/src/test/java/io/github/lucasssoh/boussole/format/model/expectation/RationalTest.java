package io.github.lucasssoh.boussole.format.model.expectation;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class RationalTest {

    @Test
    void decimalsAndFractionsAreExact() {
        assertThat(parse("0.75")).isEqualTo(parse("3/4")).isEqualTo(parse("0,75")).isEqualTo(parse("6/8"));
        assertThat(parse("-2.5")).hasToString("-5/2");
        assertThat(parse("48")).hasToString("48");
        assertThat(parse("1.5/3")).isEqualTo(parse("1/2"));
    }

    @Test
    void anythingElseIsNotANumber() {
        assertThat(Rational.parse("quarante")).isEmpty();
        assertThat(Rational.parse("1/0")).isEmpty();
        assertThat(Rational.parse("1e3")).isEmpty();
        assertThat(Rational.parse("")).isEmpty();
    }

    @Test
    void aCalculationTypedByTheLearnerIsEvaluated() {
        assertThat(Rational.evaluate("(7*13)/10")).contains(parse("9.1"));
        assertThat(Rational.evaluate("1 + 2 × 3")).contains(parse("7"));
        assertThat(Rational.evaluate("(1 + 2) · 3")).contains(parse("9"));
        assertThat(Rational.evaluate("-(1/2) + 1,5")).contains(parse("1"));
        assertThat(Rational.evaluate("26 ÷ 2")).contains(parse("13"));
        assertThat(Rational.evaluate("3/4")).contains(parse("0.75"));
        assertThat(Rational.evaluate("1/(2-2)")).isEmpty();
        assertThat(Rational.evaluate("(1+2")).isEmpty();
        assertThat(Rational.evaluate("1+")).isEmpty();
        assertThat(Rational.evaluate("quarante")).isEmpty();
        assertThat(Rational.evaluate("")).isEmpty();
    }

    @Test
    void comparesAndMeasuresDistance() {
        assertThat(parse("1/3").compareTo(parse("0.33"))).isPositive();
        assertThat(parse("0.3").subtract(parse("1/3")).abs()).isEqualTo(parse("1/30"));
    }

    private static Rational parse(String text) {
        return Rational.parse(text).orElseThrow();
    }
}
