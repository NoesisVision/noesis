package vision.noesis.parser.core.bytecode;

import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.stream.Stream;
import org.objectweb.asm.ClassReader;
import org.objectweb.asm.ClassVisitor;
import org.objectweb.asm.FieldVisitor;
import org.objectweb.asm.MethodVisitor;
import org.objectweb.asm.Opcodes;

final class ClassFileDetails {
    record MethodDetails(List<String> parameterNames, List<Integer> parameterFlags, boolean varargs, int position) {
        boolean isSynthetic(int index) {
            return parameterFlags != null && (parameterFlags.get(index) & Opcodes.ACC_SYNTHETIC) != 0;
        }
    }

    static Path versionsDirectory(Path classDirectory) {
        return classDirectory.resolve("META-INF").resolve("versions");
    }

    private final Map<String, MethodDetails> methods = new HashMap<>();
    private final Map<String, Object> constants = new HashMap<>();
    private boolean parameterNamesMissing;

    static ClassFileDetails read(Path classDirectory) throws IOException {
        ClassFileDetails details = new ClassFileDetails();
        if (!Files.isDirectory(classDirectory)) return details;
        try (Stream<Path> files = Files.walk(classDirectory)) {
            Path versions = versionsDirectory(classDirectory);
            for (Path file : files.filter(path -> path.toString().endsWith(".class") && !path.startsWith(versions)).sorted().toList()) {
                try (InputStream in = Files.newInputStream(file)) {
                    new ClassReader(in).accept(details.visitor(), ClassReader.SKIP_CODE | ClassReader.SKIP_FRAMES);
                }
            }
        }
        return details;
    }

    MethodDetails method(String className, String name, String descriptor) {
        return methods.get(className + "#" + name + descriptor);
    }

    Object constant(String className, String fieldName) {
        return constants.get(className + "." + fieldName);
    }

    boolean parameterNamesMissing() {
        return parameterNamesMissing;
    }

    private ClassVisitor visitor() {
        return new ClassVisitor(Opcodes.ASM9) {
            private String className;
            private int methodCount;

            @Override
            public void visit(int version, int access, String name, String signature, String superName, String[] interfaces) {
                className = name.replace('/', '.');
                methodCount = 0;
            }

            @Override
            public FieldVisitor visitField(int access, String name, String descriptor, String signature, Object value) {
                if (value != null) constants.put(className + "." + name, value);
                return null;
            }

            @Override
            public MethodVisitor visitMethod(int access, String name, String descriptor, String signature, String[] exceptions) {
                boolean varargs = (access & Opcodes.ACC_VARARGS) != 0;
                boolean synthetic = (access & (Opcodes.ACC_SYNTHETIC | Opcodes.ACC_BRIDGE)) != 0;
                int parameterCount = org.objectweb.asm.Type.getArgumentTypes(descriptor).length;
                List<String> names = new ArrayList<>();
                List<Integer> flags = new ArrayList<>();
                String key = className + "#" + name + descriptor;
                int position = methodCount++;
                return new MethodVisitor(Opcodes.ASM9) {
                    @Override
                    public void visitParameter(String parameterName, int parameterAccess) {
                        names.add(parameterName == null ? "" : parameterName);
                        flags.add(parameterAccess);
                    }

                    @Override
                    public void visitEnd() {
                        boolean present = names.size() == parameterCount && parameterCount > 0;
                        boolean named = present && names.stream().noneMatch(String::isEmpty);
                        if (parameterCount > 0 && !named && !synthetic && !name.equals("<clinit>")) parameterNamesMissing = true;
                        methods.put(key, new MethodDetails(named ? List.copyOf(names) : null, present ? List.copyOf(flags) : null, varargs, position));
                    }
                };
            }
        };
    }
}
