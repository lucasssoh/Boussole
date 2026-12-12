package io.github.lucasssoh.boussole.format.model.expectation;

import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.Optional;
import java.util.regex.Pattern;

/**
 * An exact number, so that {@code 3/4} and {@code 0.75} are equal. Always reduced, with a
 * positive denominator.
 */
public record Rational(BigInteger numerator, BigInteger denominator) implements Comparable<Rational> {

    private static final Pattern FRACTION = Pattern.compile("\\s*(-?\\d+(?:[.,]\\d+)?)\\s*/\\s*(\\d+(?:[.,]\\d+)?)\\s*");
    private static final Pattern DECIMAL = Pattern.compile("\\s*(-?\\d+(?:[.,]\\d+)?)\\s*");

    public static final Rational ZERO = new Rational(BigInteger.ZERO, BigInteger.ONE);

    public Rational {
        if (denominator.signum() == 0) {
            throw new IllegalArgumentException("denominator is zero");
        }
        if (denominator.signum() < 0) {
            numerator = numerator.negate();
            denominator = denominator.negate();
        }
        BigInteger gcd = numerator.gcd(denominator);
        if (!gcd.equals(BigInteger.ONE) && gcd.signum() != 0) {
            numerator = numerator.divide(gcd);
            denominator = denominator.divide(gcd);
        }
    }

    /** Reads {@code 48}, {@code -2.5}, {@code 1,5} or {@code 3/4}. */
    public static Optional<Rational> parse(String text) {
        var fraction = FRACTION.matcher(text);
        if (fraction.matches()) {
            Rational denominator = ofDecimal(fraction.group(2));
            return denominator.equals(ZERO)
                    ? Optional.empty()
                    : Optional.of(ofDecimal(fraction.group(1)).divide(denominator));
        }
        var decimal = DECIMAL.matcher(text);
        return decimal.matches() ? Optional.of(ofDecimal(decimal.group(1))) : Optional.empty();
    }

    /**
     * Reads what a learner types for a number: a number as {@link #parse} reads it, or a calculation
     * of numbers with {@code + - * × · / ÷} and parentheses, such as {@code (7*13)/10} or
     * {@code 1,3 × 7}. Empty when it is not one, or divides by zero.
     */
    public static Optional<Rational> evaluate(String text) {
        Optional<Rational> number = parse(text);
        if (number.isPresent()) {
            return number;
        }
        try {
            Calculation calculation = new Calculation(text.replace('−', '-').replaceAll("\\s+", ""));
            Rational value = calculation.sum();
            return calculation.done() ? Optional.of(value) : Optional.empty();
        } catch (ArithmeticException | IllegalArgumentException wrong) {
            return Optional.empty();
        }
    }

    /** A calculation read from left to right: sums of products of numbers, signs and parentheses. */
    private static final class Calculation {
        private final String text;
        private int at;

        Calculation(String text) {
            this.text = text;
        }

        boolean done() {
            return at == text.length();
        }

        Rational sum() {
            Rational value = product();
            while (at < text.length() && (text.charAt(at) == '+' || text.charAt(at) == '-')) {
                char sign = text.charAt(at++);
                Rational next = product();
                value = sign == '+' ? value.add(next) : value.subtract(next);
            }
            return value;
        }

        Rational product() {
            Rational value = factor();
            while (at < text.length() && "*×·x/÷:".indexOf(text.charAt(at)) >= 0) {
                char sign = text.charAt(at++);
                Rational next = factor();
                if ("/÷:".indexOf(sign) >= 0) {
                    if (next.equals(ZERO)) {
                        throw new ArithmeticException("division by zero");
                    }
                    value = value.divide(next);
                } else {
                    value = value.multiply(next);
                }
            }
            return value;
        }

        Rational factor() {
            if (at < text.length() && (text.charAt(at) == '-' || text.charAt(at) == '+')) {
                char sign = text.charAt(at++);
                Rational value = factor();
                return sign == '-' ? ZERO.subtract(value) : value;
            }
            if (at < text.length() && text.charAt(at) == '(') {
                at++;
                Rational value = sum();
                if (at >= text.length() || text.charAt(at) != ')') {
                    throw new IllegalArgumentException("unclosed parenthesis");
                }
                at++;
                return value;
            }
            int start = at;
            while (at < text.length() && (Character.isDigit(text.charAt(at))
                    || ((text.charAt(at) == '.' || text.charAt(at) == ',') && at > start && at + 1 < text.length()
                            && Character.isDigit(text.charAt(at + 1))))) {
                at++;
            }
            if (start == at) {
                throw new IllegalArgumentException("a number is missing");
            }
            return ofDecimal(text.substring(start, at));
        }
    }

    private static Rational ofDecimal(String text) {
        BigDecimal value = new BigDecimal(text.replace(',', '.'));
        return value.scale() <= 0
                ? new Rational(value.toBigIntegerExact(), BigInteger.ONE)
                : new Rational(value.unscaledValue(), BigInteger.TEN.pow(value.scale()));
    }

    public Rational subtract(Rational other) {
        return new Rational(
                numerator.multiply(other.denominator).subtract(other.numerator.multiply(denominator)),
                denominator.multiply(other.denominator));
    }

    public Rational add(Rational other) {
        return new Rational(
                numerator.multiply(other.denominator).add(other.numerator.multiply(denominator)),
                denominator.multiply(other.denominator));
    }

    public Rational multiply(Rational other) {
        return new Rational(numerator.multiply(other.numerator), denominator.multiply(other.denominator));
    }

    public Rational divide(Rational other) {
        return new Rational(numerator.multiply(other.denominator), denominator.multiply(other.numerator));
    }

    public Rational abs() {
        return new Rational(numerator.abs(), denominator);
    }

    @Override
    public int compareTo(Rational other) {
        return numerator.multiply(other.denominator).compareTo(other.numerator.multiply(denominator));
    }

    @Override
    public String toString() {
        return denominator.equals(BigInteger.ONE) ? numerator.toString() : numerator + "/" + denominator;
    }
}
