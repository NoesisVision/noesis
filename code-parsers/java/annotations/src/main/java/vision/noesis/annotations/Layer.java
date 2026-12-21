package vision.noesis.annotations;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Places a building block in a layer of the Noesis graph — a horizontal
 * slice of the code such as domain, application or infrastructure. A
 * building block is in at most one layer.
 */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.TYPE)
public @interface Layer {

    /** The layer's name, e.g. {@code "Domain"}; annotations naming one layer share it. */
    String value();
}
