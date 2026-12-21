package vision.noesis.annotations;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Marks a class as an outgoing adapter — the system drives something outside through it (e.g. persistence, messaging, an HTTP client). */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.TYPE)
public @interface OutAdapter {

    /** The building block's name in the Noesis graph; the type's own name when left out. */
    String name() default "";
}
