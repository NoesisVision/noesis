package vision.noesis.annotations;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks a method of a building block as a behavior. A public method of a
 * building block is a behavior without it; put it on a method to name the
 * behavior, or on a method that is not public to make it one.
 */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.METHOD)
public @interface Behavior {

    /** The behavior's name in the Noesis graph; the method's own name when left out. */
    String name() default "";
}
