package vision.noesis.annotations;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

/** Marks a class as an incoming adapter — the outside world drives the system through it (e.g. a REST controller, a message listener). */
@Documented
@Retention(RetentionPolicy.RUNTIME)
@Target(ElementType.TYPE)
public @interface InAdapter {

    /** The building block's name in the Noesis graph; the type's own name when left out. */
    String name() default "";
}
