package vision.noesis.parser.maven;

import java.io.IOException;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.WeakHashMap;
import java.util.function.BiFunction;
import org.apache.maven.execution.MavenExecutionRequest;
import org.apache.maven.execution.MavenSession;
import org.apache.maven.project.MavenProject;
import vision.noesis.parser.model.CodeModelWriter;
import vision.noesis.parser.model.Diagnostic;
import vision.noesis.parser.model.Language;
import vision.noesis.parser.model.ManifestArtifact;
import vision.noesis.parser.model.ParseManifest;

final class ReactorState {
    private static final Map<MavenExecutionRequest, ReactorState> BY_BUILD = Collections.synchronizedMap(new WeakHashMap<>());

    private final List<MavenProject> order;
    private final Map<Integer, ManifestArtifact> written = new TreeMap<>();
    private final Set<String> usedFileNames = new HashSet<>();
    private final List<Diagnostic> diagnostics = new ArrayList<>();

    private ReactorState(List<MavenProject> order) {
        this.order = order;
    }

    static ReactorState of(MavenSession session) {
        return BY_BUILD.computeIfAbsent(session.getRequest(), request -> new ReactorState(session.getProjects()));
    }

    synchronized String fileFor(MavenProject project) {
        String name = project.getArtifactId();
        String candidate = name;
        for (int i = 2; !usedFileNames.add(candidate.toLowerCase(Locale.ROOT)); i++) candidate = name + "~" + i;
        return CodeModelWriter.artifactFile(Language.JAVA, candidate);
    }

    synchronized void written(MavenProject project, ManifestArtifact artifact) {
        written.put(order.indexOf(project), artifact);
    }

    synchronized void diagnostic(Diagnostic diagnostic) {
        diagnostics.add(diagnostic);
    }

    synchronized void writeManifest(Path outputRoot, BiFunction<List<ManifestArtifact>, List<Diagnostic>, ParseManifest> manifest)
            throws IOException {
        CodeModelWriter.writeManifest(outputRoot, manifest.apply(new ArrayList<>(written.values()), new ArrayList<>(diagnostics)));
    }
}
