package vision.noesis.parser.core;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeMap;
import java.util.TreeSet;
import java.util.stream.Collectors;
import vision.noesis.parser.model.AccessKind;
import vision.noesis.parser.model.Annotation;
import vision.noesis.parser.model.CanonicalString;
import vision.noesis.parser.model.NamespaceNode;
import vision.noesis.parser.model.TypeParameterConstraint;
import vision.noesis.parser.model.AnnotationArgument;
import vision.noesis.parser.model.AnnotationValue;
import vision.noesis.parser.model.CodeModelFile;
import vision.noesis.parser.model.DeclarationNode;
import vision.noesis.parser.model.Edge;
import vision.noesis.parser.model.FieldKind;
import vision.noesis.parser.model.FieldNode;
import vision.noesis.parser.model.MethodKind;
import vision.noesis.parser.model.MethodNode;
import vision.noesis.parser.model.NodeId;
import vision.noesis.parser.model.Origin;
import vision.noesis.parser.model.StubNode;
import vision.noesis.parser.model.TypeNode;
import vision.noesis.parser.model.TypeParameter;
import vision.noesis.parser.model.TypeRef;
import vision.noesis.parser.model.TypeUseRole;

final class AgreementRules {

    private static final Set<String> EXCLUDED_BAG_KEYS = Set.of("java.strictfp", "java.nonSealed");

    private final List<String> differences = new ArrayList<>();
    private final Set<String> parsedTypePaths;
    private final Set<String> enumConstants;

    AgreementRules(List<CodeModelFile> sourceModels) {
        parsedTypePaths = sourceModels.stream().flatMap(model -> model.nodes().stream()).filter(TypeNode.class::isInstance)
                .map(node -> node.id().canonicalPath()).collect(Collectors.toSet());
        enumConstants = sourceModels.stream().flatMap(model -> model.nodes().stream()).filter(node -> node instanceof FieldNode field && field.fieldKind() == FieldKind.ENUM_MEMBER)
                .map(node -> node.id().value()).collect(Collectors.toSet());
    }

    List<String> differences() {
        return differences;
    }

    void compare(CodeModelFile source, CodeModelFile bytecode) {
        String artifact = source.artifact().name();
        Map<NodeId, DeclarationNode> sourceNodes = byId(source);
        Map<NodeId, DeclarationNode> bytecodeNodes = byId(bytecode);
        Set<NodeId> cctorOnlyInBytecode = new HashSet<>();
        for (NodeId id : bytecodeNodes.keySet()) {
            if (id.value().endsWith("#.cctor()") && !sourceNodes.containsKey(id)) cctorOnlyInBytecode.add(id);
        }
        compareNodes(artifact, sourceNodes, bytecodeNodes, cctorOnlyInBytecode);
        compareStructure(artifact, source, bytecode, cctorOnlyInBytecode, sourceNodes.keySet());
        compareBodies(artifact, source, bytecode, sourceNodes);
        compareStubs(artifact, source, bytecode);
        compareDuplicates(artifact, source, bytecode);
    }

    private void compareNodes(String artifact, Map<NodeId, DeclarationNode> source, Map<NodeId, DeclarationNode> bytecode, Set<NodeId> excluded) {
        for (NodeId id : new TreeSet<>(source.keySet())) {
            if (!bytecode.containsKey(id)) differences.add(artifact + ": node only in source: " + id);
        }
        for (NodeId id : new TreeSet<>(bytecode.keySet())) {
            if (!source.containsKey(id) && !excluded.contains(id)) differences.add(artifact + ": node only in bytecode: " + id);
        }
        for (NodeId id : new TreeSet<>(source.keySet())) {
            DeclarationNode s = source.get(id);
            DeclarationNode b = bytecode.get(id);
            if (b == null) continue;
            boolean compareOrigin = s.origin() == Origin.DECLARED;
            boolean compareFile = !s.locations().isEmpty() && !(s instanceof NamespaceNode);
            Object sourceEnclosing = s.languageSpecific().get("java.enclosingMethod");
            boolean dropEnclosingMethod = b.languageSpecific().get("java.enclosingMethod") == null && sourceEnclosing != null && sourceEnclosing.toString().startsWith("F:");
            Map<String, String> left = projection(s, compareOrigin, compareFile, dropEnclosingMethod);
            Map<String, String> right = projection(b, compareOrigin, compareFile, dropEnclosingMethod);
            for (String field : left.keySet()) {
                if (!left.get(field).equals(right.get(field))) differences.add(artifact + ": " + id + " " + field + ": source=" + left.get(field) + " bytecode=" + right.get(field));
            }
        }
    }

    private static final Set<String> SOURCE_RETENTION = Set.of("java.lang.Override", "java.lang.SuppressWarnings");

    private static Map<String, String> projection(DeclarationNode node, boolean compareOrigin, boolean compareFile, boolean dropEnclosingMethod) {
        Map<String, String> fields = new TreeMap<>();
        fields.put("name", node.name());
        if (compareOrigin) fields.put("origin", node.origin().id());
        if (compareFile) fields.put("file", node.locations().isEmpty() ? "" : node.locations().get(0).file());
        fields.put("annotations", annotations(node.annotations()));
        Map<String, Object> bag = new TreeMap<>(node.languageSpecific().entries());
        EXCLUDED_BAG_KEYS.forEach(bag::remove);
        if (dropEnclosingMethod) bag.remove("java.enclosingMethod");
        fields.put("bag", bag.toString());
        if (node instanceof TypeNode type) {
            fields.put("typeKind", type.typeKind().id());
            fields.put("visibility", type.visibility().id());
            fields.put("modifiers", sorted(type.modifiers()));
            fields.put("typeParameters", typeParameters(type.typeParameters()));
        } else if (node instanceof MethodNode method) {
            fields.put("methodKind", method.methodKind().id());
            fields.put("visibility", method.visibility().id());
            fields.put("modifiers", sorted(method.modifiers()));
            fields.put("bodiless", Boolean.toString(method.bodiless()));
            fields.put("typeParameters", typeParameters(method.typeParameters()));
            fields.put("parameters", method.signature().parameters().stream()
                    .map(p -> p.name() + ":" + canonical(p.type()) + (p.variadic() ? "..." : "") + annotations(p.annotations())).collect(Collectors.joining(", ")));
            fields.put("returnType", canonical(method.signature().returnType()));
        } else if (node instanceof FieldNode field) {
            fields.put("fieldKind", field.fieldKind().id());
            fields.put("visibility", field.visibility().id());
            fields.put("modifiers", sorted(field.modifiers()));
            fields.put("type", canonical(field.type()));
            fields.put("constantValue", String.valueOf(field.constantValue()));
        }
        return fields;
    }

    private static String sorted(List<? extends Enum<?>> values) {
        return values.stream().map(Enum::name).sorted().collect(Collectors.joining(","));
    }

    private static String typeParameters(List<TypeParameter> parameters) {
        return parameters.stream().map(p -> p.name() + "@" + p.ordinal() + p.constraints().stream()
                .map(constraint -> constraint instanceof TypeParameterConstraint.TypeConstraint t ? canonical(t.type()) : constraint.toString()).collect(Collectors.toList())).collect(Collectors.joining(", "));
    }

    private static String annotations(List<Annotation> annotations) {
        return annotations.stream().filter(a -> !SOURCE_RETENTION.contains(a.type().canonical()))
                .map(AgreementRules::annotation).sorted().collect(Collectors.joining(" "));
    }

    private static String annotation(Annotation annotation) {
        return annotation.type().canonical() + "(" + annotation.arguments().stream().sorted(java.util.Comparator.comparing(AnnotationArgument::name))
                .map(arg -> arg.name() + "=" + value(arg.value())).collect(Collectors.joining(",")) + ")";
    }

    private static String value(AnnotationValue value) {
        if (value instanceof AnnotationValue.Nested nested) return annotation(nested.annotation());
        if (value instanceof AnnotationValue.Array array) return array.items().stream().map(AgreementRules::value).collect(Collectors.joining(",", "[", "]"));
        return value.toString();
    }

    static String canonical(TypeRef type) {
        return CanonicalString.of(ownArgumentsOnly(type));
    }

    private static TypeRef ownArgumentsOnly(TypeRef type) {
        if (type instanceof TypeRef.Named named) {
            List<TypeRef> arguments = named.typeArguments().stream().map(AgreementRules::ownArgumentsOnly).collect(Collectors.toList());
            int own = ownArity(named.type().canonicalPath());
            if (arguments.size() > own) arguments = arguments.subList(arguments.size() - own, arguments.size());
            return new TypeRef.Named(named.type(), arguments, named.unbound(), named.nullable());
        }
        if (type instanceof TypeRef.Array array) return new TypeRef.Array(ownArgumentsOnly(array.element()), array.rank(), array.nullable());
        return type;
    }

    private static int ownArity(String typePath) {
        int tick = typePath.lastIndexOf('`');
        if (tick < 0 || typePath.indexOf('+', tick) >= 0) return 0;
        return Integer.parseInt(typePath.substring(tick + 1));
    }

    private void compareStructure(String artifact, CodeModelFile source, CodeModelFile bytecode, Set<NodeId> excluded, Set<NodeId> declared) {
        Set<String> left = structural(source, excluded, declared);
        Set<String> right = structural(bytecode, excluded, declared);
        for (String edge : left) if (!right.contains(edge)) differences.add(artifact + ": edge only in source: " + edge);
        for (String edge : right) if (!left.contains(edge)) differences.add(artifact + ": edge only in bytecode: " + edge);
    }

    private static Set<String> structural(CodeModelFile model, Set<NodeId> excluded, Set<NodeId> declared) {
        Set<String> edges = new TreeSet<>();
        for (Edge edge : model.edges()) {
            if (edge instanceof Edge.Contains e) {
                if (!excluded.contains(e.to())) edges.add("CONTAINS " + e.from() + " -> " + e.to());
            } else if (edge instanceof Edge.Extends e) {
                if (declared.contains(e.from())) edges.add("EXTENDS " + e.from() + " -> " + canonical(e.to()));
            } else if (edge instanceof Edge.Implements e) {
                if (declared.contains(e.from())) edges.add("IMPLEMENTS " + e.from() + " -> " + canonical(e.to()));
            } else if (edge instanceof Edge.Overrides e) edges.add("OVERRIDES " + e.from() + " -> " + e.to());
            else if (edge instanceof Edge.ImplementsMember e) edges.add("IMPLEMENTS_MEMBER " + e.from() + " -> " + e.to() + " | " + canonical(e.interfaceType()) + " | on " + e.declaredOn());
        }
        return edges;
    }

    private static final Set<String> COMPILER_INSERTED = Set.of("close()", "iterator()", "hasNext()", "next()");

    private void compareBodies(String artifact, CodeModelFile source, CodeModelFile bytecode, Map<NodeId, DeclarationNode> sourceNodes) {
        Set<NodeId> methods = declared(sourceNodes, MethodKind.METHOD);
        Map<String, Long> sourceCalls = calls(source, methods);
        Map<String, Long> bytecodeCalls = calls(bytecode, methods);
        for (Map.Entry<String, Long> call : sourceCalls.entrySet()) {
            long other = bytecodeCalls.getOrDefault(call.getKey(), 0L);
            if (other < call.getValue()) differences.add(artifact + ": INVOKES only in source: " + call.getKey() + times(call.getValue(), other));
        }
        for (Map.Entry<String, Long> call : bytecodeCalls.entrySet()) {
            long other = sourceCalls.getOrDefault(call.getKey(), 0L);
            if (other == 0 && isParsedTarget(call.getKey()) && !isCompilerInserted(call.getKey())) {
                differences.add(artifact + ": INVOKES to a parsed target only in bytecode: " + call.getKey() + times(other, call.getValue()));
            }
        }
        Map<String, Long> sourceAccesses = accesses(source, methods);
        Map<String, Long> bytecodeAccesses = accesses(bytecode, methods);
        for (Map.Entry<String, Long> access : sourceAccesses.entrySet()) {
            long other = bytecodeAccesses.getOrDefault(access.getKey(), 0L);
            if (other < access.getValue() && !isEnumConstantAccess(access.getKey())) differences.add(artifact + ": ACCESSES only in source: " + access.getKey() + times(access.getValue(), other));
        }
        for (Map.Entry<String, Long> access : bytecodeAccesses.entrySet()) {
            long other = sourceAccesses.getOrDefault(access.getKey(), 0L);
            if (other == 0 && isParsedTarget(access.getKey())) differences.add(artifact + ": ACCESSES only in bytecode: " + access.getKey() + times(other, access.getValue()));
        }
        Map<String, Long> sourceTests = typeTests(source, methods);
        Map<String, Long> bytecodeTests = typeTests(bytecode, methods);
        for (Map.Entry<String, Long> test : sourceTests.entrySet()) {
            if (!test.getValue().equals(bytecodeTests.get(test.getKey()))) differences.add(artifact + ": typeTest differs: " + test.getKey() + " source×" + test.getValue() + " bytecode×" + bytecodeTests.getOrDefault(test.getKey(), 0L));
        }
        for (String test : bytecodeTests.keySet()) {
            if (!sourceTests.containsKey(test)) differences.add(artifact + ": typeTest only in bytecode: " + test);
        }
        Set<NodeId> constructors = declared(sourceNodes, MethodKind.CONSTRUCTOR);
        Map<String, Long> constructorCalls = calls(bytecode, constructors);
        for (Map.Entry<String, Long> call : calls(source, constructors).entrySet()) {
            long other = constructorCalls.getOrDefault(call.getKey(), 0L);
            if (other < call.getValue()) differences.add(artifact + ": INVOKES only in source: " + call.getKey() + times(call.getValue(), other));
        }
        Map<String, Long> constructorAccesses = accesses(bytecode, constructors);
        for (Map.Entry<String, Long> access : accesses(source, constructors).entrySet()) {
            long other = constructorAccesses.getOrDefault(access.getKey(), 0L);
            if (other < access.getValue() && !isEnumConstantAccess(access.getKey())) differences.add(artifact + ": ACCESSES only in source: " + access.getKey() + times(access.getValue(), other));
        }
    }

    private static Set<NodeId> declared(Map<NodeId, DeclarationNode> sourceNodes, MethodKind kind) {
        return sourceNodes.values().stream()
                .filter(node -> node instanceof MethodNode m && m.methodKind() == kind && m.origin() == Origin.DECLARED)
                .map(DeclarationNode::id).collect(Collectors.toSet());
    }

    private static String times(long source, long bytecode) {
        return source + bytecode == 1 ? "" : " (source×" + source + " vs bytecode×" + bytecode + ")";
    }

    private boolean isParsedTarget(String key) {
        return !key.contains(" -> #");
    }

    private boolean isEnumConstantAccess(String key) {
        return enumConstants.contains(key.substring(key.indexOf(" -> ") + 4, key.lastIndexOf(' ')));
    }

    private static boolean isCompilerInserted(String key) {
        String target = key.substring(key.indexOf(" -> ") + 4);
        if (target.contains(" ")) target = target.substring(0, target.indexOf(' '));
        return COMPILER_INSERTED.contains(target.substring(target.indexOf('#') + 1));
    }

    private Map<String, Long> calls(CodeModelFile model, Set<NodeId> from) {
        Map<String, Long> calls = new TreeMap<>();
        for (Edge edge : model.edges()) {
            if (edge instanceof Edge.Invokes e && from.contains(e.from())) {
                String typePath = e.to().canonicalPath().substring(0, e.to().canonicalPath().indexOf('#'));
                String target = parsedTypePaths.contains(typePath) ? e.to().value() : "#" + e.to().canonicalPath().substring(e.to().canonicalPath().indexOf('#') + 1);
                calls.merge(e.from() + " -> " + target + (e.site().viaClosure() ? " (closure)" : ""), 1L, Long::sum);
            }
        }
        return calls;
    }

    private Map<String, Long> accesses(CodeModelFile model, Set<NodeId> from) {
        Map<String, Long> accesses = new TreeMap<>();
        for (Edge edge : model.edges()) {
            if (edge instanceof Edge.Accesses e && from.contains(e.from())) {
                String typePath = e.to().canonicalPath().substring(0, e.to().canonicalPath().lastIndexOf('.'));
                String target = parsedTypePaths.contains(typePath) ? e.to().value() : "#" + e.to().canonicalPath();
                List<AccessKind> kinds = e.access() == AccessKind.READ_WRITE ? List.of(AccessKind.READ, AccessKind.WRITE) : List.of(e.access());
                for (AccessKind kind : kinds) accesses.merge(e.from() + " -> " + target + " " + kind.id(), 1L, Long::sum);
            }
        }
        return accesses;
    }

    private static Map<String, Long> typeTests(CodeModelFile model, Set<NodeId> from) {
        Map<String, Long> tests = new TreeMap<>();
        for (Edge edge : model.edges()) {
            if (edge instanceof Edge.UsesType e && e.role() == TypeUseRole.TYPE_TEST && from.contains(e.from())) {
                tests.merge(e.from() + " -> " + canonical(e.to()), 1L, Long::sum);
            }
        }
        return tests;
    }

    private void compareStubs(String artifact, CodeModelFile source, CodeModelFile bytecode) {
        Map<NodeId, StubNode> right = bytecode.stubs().stream().collect(Collectors.toMap(StubNode::id, stub -> stub));
        for (StubNode stub : source.stubs()) {
            if (SOURCE_RETENTION.contains(stub.id().canonicalPath())) continue;
            StubNode other = right.get(stub.id());
            if (other == null) differences.add(artifact + ": stub only in source: " + stub.id());
            else if (!String.valueOf(stub.artifact()).equals(String.valueOf(other.artifact())) || stub.kind() != other.kind() || !java.util.Objects.equals(stub.typeKind(), other.typeKind())) {
                differences.add(artifact + ": stub differs: " + stub + " vs " + other);
            }
        }
    }

    private void compareDuplicates(String artifact, CodeModelFile source, CodeModelFile bytecode) {
        List<String> left = duplicateIds(source);
        List<String> right = duplicateIds(bytecode);
        if (!left.equals(right)) differences.add(artifact + ": " + Diagnostics.DUPLICATE_ID + " differs: source=" + left + " bytecode=" + right);
    }

    private static List<String> duplicateIds(CodeModelFile model) {
        String prefix = "Declared twice: ";
        return model.diagnostics().stream().filter(d -> d.code().equals(Diagnostics.DUPLICATE_ID)).map(d -> {
            String message = d.message();
            int end = message.indexOf(", by ");
            return end < 0 ? message : message.substring(prefix.length(), end);
        }).sorted().collect(Collectors.toList());
    }

    private static Map<NodeId, DeclarationNode> byId(CodeModelFile model) {
        Map<NodeId, DeclarationNode> nodes = new HashMap<>();
        for (DeclarationNode node : model.nodes()) nodes.put(node.id(), node);
        return nodes;
    }

    static String describe(TypeRef type) {
        return type.canonical();
    }
}
