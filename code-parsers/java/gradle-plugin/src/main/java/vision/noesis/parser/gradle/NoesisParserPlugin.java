package vision.noesis.parser.gradle;

import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.Properties;
import org.gradle.api.Plugin;
import org.gradle.api.Project;
import org.gradle.api.plugins.JavaPlugin;
import org.gradle.api.provider.Provider;
import org.gradle.api.provider.ProviderFactory;
import org.gradle.api.tasks.TaskProvider;
import org.gradle.api.tasks.compile.JavaCompile;

/**
 * Registers one {@code noesisParse} task on the root project that parses every project of the build with the {@code java}
 * plugin, so the model has every module and one manifest whichever project the plugin is applied to. Applying it a
 * second time (in another project, or through {@code allprojects}) adds nothing: the task and the {@code noesis}
 * extension are shared. Every setting is also a Gradle property ({@code -Pnoesis.engine=bytecode}) that wins over the
 * build's {@code noesis { }} block. When {@code noesisParse} is asked for, a compile error fails no compile task, so the
 * parse reads every project with the compiler's errors in its model; any other build compiles as the build says.
 */
public class NoesisParserPlugin implements Plugin<Project> {

    public static final String TASK_NAME = "noesisParse";
    public static final String EXTENSION_NAME = "noesis";

    private static final String DEFAULT_OUT = ".noesis/tmp/parser";

    @Override
    public void apply(Project project) {
        Project root = project.getRootProject();
        NoesisExtension extension = root.getExtensions().findByType(NoesisExtension.class);
        if (extension == null) {
            extension = root.getExtensions().create(EXTENSION_NAME, NoesisExtension.class);
            defaults(root, extension);
            register(root, extension);
        }
        if (project != root) project.getExtensions().add(NoesisExtension.class, EXTENSION_NAME, extension);
    }

    private static void defaults(Project root, NoesisExtension extension) {
        extension.getOut().convention(root.getLayout().getProjectDirectory().dir(DEFAULT_OUT));
        extension.getRepositoryRoot().convention(root.getLayout().getProjectDirectory());
        extension.getRepository().convention(extension.getRepositoryRoot().map(directory -> directory.getAsFile().toPath().toAbsolutePath().normalize().getFileName().toString()));
        extension.getRevision().convention("");
        extension.getEngine().convention("source");
    }

    private static void register(Project root, NoesisExtension extension) {
        ProviderFactory providers = root.getProviders();
        TaskProvider<ParseTask> parse = root.getTasks().register(TASK_NAME, ParseTask.class, task -> {
            task.setGroup("verification");
            task.setDescription("Parses the Java projects of the build into the Noesis code model.");
            task.getOutputRoot().set(root.getLayout().getProjectDirectory().dir(providers.gradleProperty("noesis.out")).orElse(extension.getOut()));
            task.getRepositoryRoot().set(root.getLayout().getProjectDirectory().dir(providers.gradleProperty("noesis.repositoryRoot")).orElse(extension.getRepositoryRoot()));
            task.getRepositoryName().set(providers.gradleProperty("noesis.repository").orElse(extension.getRepository()));
            task.getRevision().set(providers.gradleProperty("noesis.revision").orElse(extension.getRevision()));
            task.getEngine().set(providers.gradleProperty("noesis.engine").orElse(extension.getEngine()));
            task.getRelease().set(providers.gradleProperty("noesis.release").map(Integer::parseInt).orElse(extension.getRelease()));
            task.getRootFile().set(ProjectInputs.rootFile(root));
            task.getPluginVersion().set(pluginVersion());
        });
        if (parseRequested(root.getGradle().getStartParameter().getTaskNames())) {
            root.allprojects(project -> project.getTasks().withType(JavaCompile.class).configureEach(compile -> compile.getOptions().setFailOnError(false)));
        }
        root.allprojects(project -> project.getPluginManager().withPlugin("java", applied -> {
            Provider<ModuleInputs> inputs = ProjectInputs.of(project);
            parse.configure(task -> {
                task.getModules().add(inputs);
                task.dependsOn(project.getTasks().named(JavaPlugin.CLASSES_TASK_NAME));
            });
        }));
    }

    static boolean parseRequested(List<String> taskNames) {
        return taskNames.stream().anyMatch(name -> name.equals(TASK_NAME) || name.endsWith(":" + TASK_NAME));
    }

    static String pluginVersion() {
        try (InputStream in = NoesisParserPlugin.class.getResourceAsStream("plugin.properties")) {
            if (in == null) return "0.0.0";
            Properties properties = new Properties();
            properties.load(in);
            String version = properties.getProperty("version", "").trim();
            return version.isEmpty() || version.startsWith("${") ? "0.0.0" : version;
        } catch (IOException e) {
            return "0.0.0";
        }
    }
}
