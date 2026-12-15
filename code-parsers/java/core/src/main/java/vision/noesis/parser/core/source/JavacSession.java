package vision.noesis.parser.core.source;

import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.util.DocTrees;
import com.sun.source.util.JavacTask;
import com.sun.source.util.Trees;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.net.URI;
import java.nio.file.FileSystemLoopException;
import java.nio.file.FileVisitOption;
import java.nio.file.FileVisitResult;
import java.nio.file.FileVisitor;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.SimpleFileVisitor;
import java.nio.file.attribute.BasicFileAttributes;
import java.util.ArrayList;
import java.util.EnumSet;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import javax.lang.model.util.Elements;
import javax.lang.model.util.Types;
import javax.tools.Diagnostic;
import javax.tools.DiagnosticCollector;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.StandardLocation;
import javax.tools.ToolProvider;
import vision.noesis.parser.core.ArtifactInput;
import vision.noesis.parser.core.ClasspathEntry;
import vision.noesis.parser.core.java.ReleaseClassFiles;

final class JavacSession implements AutoCloseable {

    private final StandardJavaFileManager fileManager;
    private final JavacTask task;
    private final DiagnosticCollector<JavaFileObject> diagnostics;
    private final List<CompilationUnitTree> units;
    private final Map<URI, CompilationUnitTree> unitsByUri = new HashMap<>();
    private final Trees trees;
    private final DocTrees docTrees;
    private final Elements elements;
    private final Types types;
    private final int release;
    private ReleaseClassFiles releaseClassFiles;
    private boolean releaseClassFilesOpened;

    private JavacSession(StandardJavaFileManager fileManager, JavacTask task, DiagnosticCollector<JavaFileObject> diagnostics, List<CompilationUnitTree> units, int release) {
        this.release = release;
        this.fileManager = fileManager;
        this.task = task;
        this.diagnostics = diagnostics;
        this.units = units;
        for (CompilationUnitTree unit : units) unitsByUri.put(unit.getSourceFile().toUri(), unit);
        this.trees = Trees.instance(task);
        this.docTrees = DocTrees.instance(task);
        this.elements = task.getElements();
        this.types = task.getTypes();
    }

    static JavacSession open(ArtifactInput input) throws IOException {
        JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
        if (compiler == null) return null;
        DiagnosticCollector<JavaFileObject> diagnostics = new DiagnosticCollector<>();
        StandardJavaFileManager fileManager = compiler.getStandardFileManager(diagnostics, Locale.ENGLISH, input.encoding());
        try {
            fileManager.setLocationFromPaths(StandardLocation.CLASS_PATH, classpathWithoutOwnClasses(input));
            fileManager.setLocationFromPaths(StandardLocation.SOURCE_PATH, List.of());
            List<Path> sources = sourceFiles(input.sourceRoots());
            Iterable<? extends JavaFileObject> files = fileManager.getJavaFileObjectsFromPaths(sources);
            int release = supportedRelease(compiler, input.release());
            List<String> options = new ArrayList<>(List.of(
                    "-proc:none",
                    "--release", Integer.toString(release),
                    "-implicit:none",
                    "-Xlint:-options",
                    "-Xmaxerrs", "100000",
                    "-Xmaxwarns", "100000",
                    "-encoding", input.encoding().name()));
            JavacTask task = (JavacTask) compiler.getTask(null, fileManager, diagnostics, options, null, files);
            List<CompilationUnitTree> units = new ArrayList<>();
            task.parse().forEach(units::add);
            task.analyze();
            return new JavacSession(fileManager, task, diagnostics, units, release);
        } catch (IOException | RuntimeException | Error e) {
            try {
                fileManager.close();
            } catch (IOException closing) {
                e.addSuppressed(closing);
            }
            throw e;
        }
    }

    static int supportedRelease(JavaCompiler compiler, int requested) {
        if (accepts(compiler, requested)) return requested;
        int running = Runtime.version().feature();
        if (requested > running) return running;
        for (int candidate = requested + 1; candidate < running; candidate++) {
            if (accepts(compiler, candidate)) return candidate;
        }
        return running;
    }

    private static boolean accepts(JavaCompiler compiler, int release) {
        try {
            compiler.getTask(null, null, null, List.of("--release", Integer.toString(release)), null, List.of());
            return true;
        } catch (IllegalArgumentException e) {
            return false;
        }
    }

    int release() {
        return release;
    }

    private static List<Path> classpathWithoutOwnClasses(ArtifactInput input) {
        Path own = input.outputDirectory().toAbsolutePath().normalize();
        List<Path> paths = new ArrayList<>();
        for (ClasspathEntry entry : input.classpath()) {
            if (!entry.path().toAbsolutePath().normalize().equals(own)) paths.add(entry.path());
        }
        return paths;
    }

    private static List<Path> sourceFiles(List<Path> roots) throws IOException {
        List<Path> found = new ArrayList<>();
        FileVisitor<Path> collector = new SimpleFileVisitor<>() {
            @Override
            public FileVisitResult visitFile(Path path, BasicFileAttributes attributes) {
                if (attributes.isRegularFile() && path.toString().endsWith(".java") && !path.getFileName().toString().equals("module-info.java")) found.add(path);
                return FileVisitResult.CONTINUE;
            }

            @Override
            public FileVisitResult visitFileFailed(Path path, IOException e) throws IOException {
                if (e instanceof FileSystemLoopException) return FileVisitResult.CONTINUE;
                throw e;
            }
        };
        for (Path root : roots) {
            if (Files.isDirectory(root)) Files.walkFileTree(root, EnumSet.of(FileVisitOption.FOLLOW_LINKS), Integer.MAX_VALUE, collector);
        }
        found.sort(null);
        Set<Path> realPaths = new HashSet<>();
        List<Path> files = new ArrayList<>();
        for (Path file : found) {
            if (realPaths.add(file.toRealPath())) files.add(file);
        }
        return files;
    }

    List<CompilationUnitTree> units() {
        return units;
    }

    CompilationUnitTree unitOf(URI uri) {
        return unitsByUri.get(uri);
    }

    List<Diagnostic<? extends JavaFileObject>> diagnostics() {
        return diagnostics.getDiagnostics();
    }

    Trees trees() {
        return trees;
    }

    DocTrees docTrees() {
        return docTrees;
    }

    Elements elements() {
        return elements;
    }

    Types types() {
        return types;
    }

    URI classFileOf(String binaryName) {
        try {
            JavaFileObject file = fileManager.getJavaFileForInput(StandardLocation.CLASS_PATH, binaryName, JavaFileObject.Kind.CLASS);
            return file == null ? null : file.toUri();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    Optional<String> platformModuleOf(String binaryName) {
        if (!releaseClassFilesOpened) {
            releaseClassFilesOpened = true;
            releaseClassFiles = ReleaseClassFiles.open(release).orElse(null);
        }
        return releaseClassFiles == null ? Optional.empty() : releaseClassFiles.moduleOfClass(binaryName);
    }

    String sourceText(CompilationUnitTree unit) {
        try {
            return unit.getSourceFile().getCharContent(true).toString();
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Override
    public void close() throws IOException {
        if (releaseClassFiles != null) releaseClassFiles.close();
        fileManager.close();
    }
}
