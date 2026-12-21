package vision.noesis.annotations;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/**
 * Marks a class as an application service — the building block that exposes
 * handler behaviors for {@link Command}, {@link Query} and {@link Event} messages.
 */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.TYPE)
public @interface ApplicationService {

    /** The building block's name in the Noesis graph; the type's own name when left out. */
    String name() default "";
}
