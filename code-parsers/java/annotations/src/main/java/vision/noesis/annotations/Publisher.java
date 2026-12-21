package vision.noesis.annotations;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Marks an interface as a publisher — an outgoing port that publishes events to other parts of the system or to external consumers. */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.TYPE)
public @interface Publisher {

    /** The building block's name in the Noesis graph; the type's own name when left out. */
    String name() default "";
}
