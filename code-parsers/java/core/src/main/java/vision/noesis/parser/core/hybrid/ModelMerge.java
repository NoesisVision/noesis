package vision.noesis.parser.core.hybrid;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;
import java.util.function.Consumer;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import vision.noesis.parser.core.Diagnostics;
import vision.noesis.parser.core.EngineKind;
import vision.noesis.parser.core.ModelBuilder;
import vision.noesis.parser.core.ParseSession;
import vision.noesis.parser.core.StubRegistry;
import vision.noesis.parser.core.java.JavaIds;
import vision.noesis.parser.model.Annotation;
import vision.noesis.parser.model.ArtifactNode;
import vision.noesis.parser.model.CodeModelFile;
import vision.noesis.parser.model.DeclarationNode;
import vision.noesis.parser.model.Diagnostic;
import vision.noesis.parser.model.DiagnosticSeverity;
import vision.noesis.parser.model.Edge;
import vision.noesis.parser.model.FieldNode;
import vision.noesis.parser.model.LanguageBag;
import vision.noesis.parser.model.MethodKind;
import vision.noesis.parser.model.MethodNode;
import vision.noesis.parser.model.Modifier;
import vision.noesis.parser.model.NamespaceNode;
import vision.noesis.parser.model.NodeId;
import vision.noesis.parser.model.NodeKindLetter;
import vision.noesis.parser.model.Origin;
import vision.noesis.parser.model.Parameter;
import vision.noesis.parser.model.PropertyNode;
import vision.noesis.parser.model.Signature;
import vision.noesis.parser.model.SourceSpan;
import vision.noesis.parser.model.StubKind;
import vision.noesis.parser.model.StubNode;
import vision.noesis.parser.model.TypeNode;
import vision.noesis.parser.model.TypeParameter;
import vision.noesis.parser.model.TypeParameterConstraint;
import vision.noesis.parser.model.TypeRef;
import vision.noesis.parser.model.UsageSite;

final class ModelMerge {

    static final String ENGINE_KEY = "java.engine";
    static final String PROCESSOR_MODIFIED_KEY = "java.processorModified";

    private final CodeModelFile source;
    private final CodeModelFile bytecode;
    private final Map<NodeId, DeclarationNode> sourceNodes = new LinkedHashMap<>();
    private final Map<NodeId, DeclarationNode> bytecodeNodes = new LinkedHashMap<>();
    private final Map<NodeId, DeclarationNode> reconciled = new LinkedHashMap<>();
    private final Set<NodeId> droppedSourceNodes = new HashSet<>();
    private final Set<NodeId> replacedSourceNodes = new HashSet<>();
    private final Set<Edge> droppedSourceEdges = new HashSet<>();
    private final Map<NodeId, StubNode> sourceStubs = new LinkedHashMap<>();
    private final Map<NodeId, StubNode> bytecodeStubs = new LinkedHashMap<>();
    private final Map<NodeId, DeclarationNode> added = new LinkedHashMap<>();
    private final List<Edge> addedEdges = new ArrayList<>();
    private final Map<NodeId, StubNode> addedStubs = new LinkedHashMap<>();
    private final List<Region> unboundRegions = new ArrayList<>();
    private final Map<String, TreeSet<Integer>> addedLines = new HashMap<>();
    private final Set<String> droppedFiles = new HashSet<>();
    private final Set<String> recoveredFiles = new HashSet<>();
    private final Set<String> bodilessFiles = new HashSet<>();
    private final Set<String> refilledFiles = new HashSet<>();
    private final Set<NodeId> sharedStaticInitializers;

    private record Region(String file, int start, int end) {

        static Region of(SourceSpan span) {
            return new Region(span.file(), span.startLine(), Math.max(span.startLine(), span.endLine()));
        }

        boolean holds(SourceSpan at) {
            return at != null && at.file().equals(file) && start <= at.startLine() && at.startLine() <= end;
        }
    }

    private ModelMerge(CodeModelFile source, CodeModelFile bytecode, Set<NodeId> sharedStaticInitializers) {
        this.source = source;
        this.bytecode = bytecode;
        this.sharedStaticInitializers = sharedStaticInitializers;
        for (DeclarationNode node : source.nodes()) sourceNodes.put(node.id(), node);
        for (DeclarationNode node : bytecode.nodes()) bytecodeNodes.put(node.id(), node);
        for (StubNode stub : source.stubs()) sourceStubs.put(stub.id(), stub);
        for (StubNode stub : bytecode.stubs()) bytecodeStubs.put(stub.id(), stub);
        for (Diagnostic diagnostic : source.diagnostics()) {
            if (Diagnostics.UNBOUND_SITE.equals(diagnostic.code()) && diagnostic.location() != null) unboundRegions.add(Region.of(diagnostic.location()));
            if (isDroppedFile(diagnostic)) droppedFiles.add(diagnostic.location().file());
            if (isBodilessFile(diagnostic)) bodilessFiles.add(diagnostic.location().file());
        }
    }

    private static boolean isDroppedFile(Diagnostic diagnostic) {
        return Diagnostics.FILE_NOT_PARSED.equals(diagnostic.code()) && diagnostic.severity() == DiagnosticSeverity.ERROR && diagnostic.location() != null;
    }

    private static boolean isBodilessFile(Diagnostic diagnostic) {
        return Diagnostics.FILE_NOT_PARSED.equals(diagnostic.code()) && diagnostic.severity() == DiagnosticSeverity.WARNING && diagnostic.location() != null;
    }

    static CodeModelFile merge(CodeModelFile source, CodeModelFile bytecode, ArtifactNode artifact, ParseSession session) {
        boolean noSourceModel = source.diagnostics().stream()
                .anyMatch(d -> Diagnostics.NO_COMPILER.equals(d.code()) || Diagnostics.MODULE_NOT_PARSED.equals(d.code()));
        if (noSourceModel) return bytecodeOnly(source, bytecode, artifact, session);
        CodeModelFile repairedSource = MergeInputs.repairUnresolved(source, bytecode);
        CodeModelFile attributedBytecode = MergeInputs.attributeFieldInitializers(bytecode, repairedSource);
        return new ModelMerge(repairedSource, attributedBytecode, MergeInputs.sharedStaticInitializers(bytecode, repairedSource)).merge(artifact, session);
    }

    private CodeModelFile merge(ArtifactNode artifact, ParseSession session) {
        addDeclarations();
        addStructure();
        addBodies();
        addStubs();
        ModelBuilder builder = new ModelBuilder();
        for (DeclarationNode node : source.nodes()) if (!droppedSourceNodes.contains(node.id())) builder.node(reconciled.getOrDefault(node.id(), node));
        for (DeclarationNode node : added.values()) builder.node(node);
        for (Edge edge : source.edges()) if (!droppedSourceEdges.contains(edge) && !touchesDropped(edge)) builder.edge(edge);
        for (Edge edge : addedEdges) builder.edge(edge);
        for (StubNode stub : source.stubs()) register(builder.stubs(), stub);
        for (StubNode stub : addedStubs.values()) register(builder.stubs(), stub);
        for (Diagnostic diagnostic : diagnostics()) builder.diagnostic(diagnostic);
        return builder.build(session.generator(), artifact, session);
    }

    private static CodeModelFile bytecodeOnly(CodeModelFile source, CodeModelFile bytecode, ArtifactNode artifact, ParseSession session) {
        ModelBuilder builder = new ModelBuilder();
        for (DeclarationNode node : bytecode.nodes()) builder.node(node);
        for (Edge edge : bytecode.edges()) builder.edge(edge);
        for (StubNode stub : bytecode.stubs()) register(builder.stubs(), stub);
        for (Diagnostic diagnostic : source.diagnostics()) builder.diagnostic(diagnostic);
        for (Diagnostic diagnostic : bytecode.diagnostics()) if (!source.diagnostics().contains(diagnostic)) builder.diagnostic(diagnostic);
        return builder.build(session.generator(), artifact, session);
    }

    private void addDeclarations() {
        for (DeclarationNode node : bytecode.nodes()) {
            if (sourceNodes.containsKey(node.id())) continue;
            if (node.id().value().endsWith("#" + JavaIds.STATIC_INITIALIZER_NAME + "()") && sourceNodes.containsKey(declaringType(node.id()))) {
                if (!sharedStaticInitializers.contains(declaringType(node.id()))) continue;
            }
            String droppedFile = droppedFileOf(node.id());
            if (droppedFile != null) recoveredFiles.add(droppedFile);
            added.put(node.id(), fromBytecode(node, droppedFile == null ? Origin.GENERATED : node.origin()));
        }
        Map<NodeId, Set<Integer>> sourceSiteLines = new HashMap<>();
        for (Edge edge : source.edges()) {
            UsageSite site = siteOf(edge);
            if (site != null && site.location() != null) sourceSiteLines.computeIfAbsent(edge.from(), k -> new HashSet<>()).add(site.location().startLine());
        }
        for (DeclarationNode node : source.nodes()) {
            DeclarationNode compiled = bytecodeNodes.get(node.id());
            if (compiled != null && bodilessFiles.contains(sourceFileOf(node.id()))) refilledFiles.add(sourceFileOf(node.id()));
            if (compiled == null) {
                boolean member = node.id().kind() == NodeKindLetter.METHOD || node.id().kind() == NodeKindLetter.FIELD || node.id().kind() == NodeKindLetter.PROPERTY;
                if (member && node.origin() == Origin.GENERATED && bytecodeNodes.containsKey(declaringType(node.id()))) droppedSourceNodes.add(node.id());
                continue;
            }
            if (writtenByProcessor(node, compiled, sourceSiteLines.get(node.id()))) {
                replacedSourceNodes.add(node.id());
                reconciled.put(node.id(), fromBytecode(compiled, Origin.GENERATED));
                continue;
            }
            DeclarationNode merged = reconcile(node, compiled);
            if (merged != null) reconciled.put(node.id(), merged);
        }
    }

    private static boolean writtenByProcessor(DeclarationNode node, DeclarationNode compiled, Set<Integer> sourceSiteLines) {
        if (!(node instanceof MethodNode method) || !(compiled instanceof MethodNode c) || method.methodKind() != MethodKind.CONSTRUCTOR) return false;
        if (node.origin() != Origin.GENERATED || !node.locations().isEmpty()) return false;
        if (method.visibility() != c.visibility() || !method.modifiers().equals(c.modifiers())) return true;
        return sourceSiteLines != null && !c.locations().isEmpty() && !sourceSiteLines.contains(c.locations().get(0).startLine());
    }

    private static DeclarationNode reconcile(DeclarationNode node, DeclarationNode compiled) {
        if (node instanceof TypeNode t && compiled instanceof TypeNode c) {
            List<Modifier> modifiers = modifiers(t.modifiers(), c.modifiers());
            if (modifiers.equals(t.modifiers()) && t.visibility() == c.visibility()) return null;
            return new TypeNode(t.id(), t.name(), t.origin(), t.locations(), t.annotations(), t.documentation(), withProcessorModified(t.languageSpecific()), t.typeKind(), c.visibility(), modifiers, t.typeParameters(), t.underlyingType(), t.delegateSignature(), t.aliasOf());
        }
        if (node instanceof FieldNode f && compiled instanceof FieldNode c) {
            List<Modifier> modifiers = modifiers(f.modifiers(), c.modifiers());
            if (modifiers.equals(f.modifiers()) && f.visibility() == c.visibility()) return null;
            return new FieldNode(f.id(), f.name(), f.origin(), f.locations(), f.annotations(), f.documentation(), withProcessorModified(f.languageSpecific()), f.fieldKind(), c.visibility(), modifiers, f.type(), f.passing(), f.constantValue());
        }
        if (node instanceof MethodNode m && compiled instanceof MethodNode c) {
            List<Modifier> modifiers = modifiers(m.modifiers(), c.modifiers());
            if (modifiers.equals(m.modifiers()) && m.visibility() == c.visibility()) return null;
            return new MethodNode(m.id(), m.name(), m.origin(), m.locations(), m.annotations(), m.documentation(), withProcessorModified(m.languageSpecific()), m.methodKind(), c.visibility(), modifiers, m.typeParameters(), m.signature(), m.extensionReceiver(), m.bodiless());
        }
        return null;
    }

    private static List<Modifier> modifiers(List<Modifier> declared, List<Modifier> compiled) {
        return declared.containsAll(compiled) ? declared : compiled;
    }

    private boolean touchesDropped(Edge edge) {
        if (droppedSourceNodes.isEmpty()) return false;
        if (droppedSourceNodes.contains(edge.from())) return true;
        if (edge instanceof Edge.Contains e) return droppedSourceNodes.contains(e.to());
        if (edge instanceof Edge.Overrides e) return droppedSourceNodes.contains(e.to());
        if (edge instanceof Edge.ImplementsMember e) return droppedSourceNodes.contains(e.to());
        return false;
    }

    private String droppedFileOf(NodeId id) {
        if (droppedFiles.isEmpty()) return null;
        DeclarationNode node = bytecodeNodes.get(id);
        if (node == null || node instanceof NamespaceNode) return null;
        if (!node.locations().isEmpty()) return droppedFiles.contains(node.locations().get(0).file()) ? node.locations().get(0).file() : null;
        NodeId container = containerOf(id);
        return container == null || container.kind() != NodeKindLetter.TYPE ? null : droppedFileOf(container);
    }

    private String sourceFileOf(NodeId id) {
        DeclarationNode node = sourceNodes.get(id);
        if (node == null || node instanceof NamespaceNode) return null;
        if (!node.locations().isEmpty()) return node.locations().get(0).file();
        NodeId container = containerOf(id);
        return container == null || container.kind() != NodeKindLetter.TYPE ? null : sourceFileOf(container);
    }

    private static DeclarationNode fromBytecode(DeclarationNode node, Origin origin) {
        LanguageBag bag = withEngine(node.languageSpecific());
        if (node instanceof TypeNode t) {
            return new TypeNode(t.id(), t.name(), origin, t.locations(), t.annotations(), t.documentation(), bag, t.typeKind(), t.visibility(), t.modifiers(), t.typeParameters(), t.underlyingType(), t.delegateSignature(), t.aliasOf());
        }
        if (node instanceof MethodNode m) {
            return new MethodNode(m.id(), m.name(), origin, m.locations(), m.annotations(), m.documentation(), bag, m.methodKind(), m.visibility(), m.modifiers(), m.typeParameters(), m.signature(), m.extensionReceiver(), m.bodiless());
        }
        if (node instanceof FieldNode f) {
            return new FieldNode(f.id(), f.name(), origin, f.locations(), f.annotations(), f.documentation(), bag, f.fieldKind(), f.visibility(), f.modifiers(), f.type(), f.passing(), f.constantValue());
        }
        if (node instanceof PropertyNode p) {
            return new PropertyNode(p.id(), p.name(), origin, p.locations(), p.annotations(), p.documentation(), bag, p.visibility(), p.modifiers(), p.type(), p.returnPassing(), p.parameters(), p.extensionReceiver(), p.accessors());
        }
        NamespaceNode n = (NamespaceNode) node;
        return new NamespaceNode(n.id(), n.name(), n.origin(), n.locations(), n.annotations(), n.documentation(), bag);
    }

    private void addStructure() {
        Set<NodeId> compiledExtends = new HashSet<>();
        Set<NodeId> compiledImplements = new HashSet<>();
        for (Edge edge : bytecode.edges()) {
            if (edge instanceof Edge.Extends) compiledExtends.add(edge.from());
            else if (edge instanceof Edge.Implements) compiledImplements.add(edge.from());
        }
        Set<NodeId> unresolvedExtends = new HashSet<>();
        Set<NodeId> unresolvedImplements = new HashSet<>();
        for (Edge edge : source.edges()) {
            if (edge instanceof Edge.Extends e && e.to() instanceof TypeRef.Unresolved && compiledExtends.contains(e.from())) {
                unresolvedExtends.add(e.from());
                droppedSourceEdges.add(edge);
            } else if (edge instanceof Edge.Implements e && e.to() instanceof TypeRef.Unresolved && compiledImplements.contains(e.from())) {
                unresolvedImplements.add(e.from());
                droppedSourceEdges.add(edge);
            }
        }
        Set<Edge> sourceEdges = new HashSet<>(source.edges());
        for (Edge edge : bytecode.edges()) {
            boolean take;
            if (edge instanceof Edge.Contains e) take = added.containsKey(e.from()) || added.containsKey(e.to());
            else if (edge instanceof Edge.Extends e) take = added.containsKey(e.from()) || unresolvedExtends.contains(e.from()) && !sourceEdges.contains(edge);
            else if (edge instanceof Edge.Implements e) take = added.containsKey(e.from()) || unresolvedImplements.contains(e.from()) && !sourceEdges.contains(edge);
            else if (edge instanceof Edge.Overrides e) take = added.containsKey(e.from()) || added.containsKey(e.to());
            else if (edge instanceof Edge.ImplementsMember e) take = added.containsKey(e.from()) || added.containsKey(e.to());
            else take = false;
            if (take) addedEdges.add(edge);
        }
    }

    private void addBodies() {
        Set<String> sourceSites = new HashSet<>();
        Map<String, Integer> sourceInRegion = new HashMap<>();
        for (Edge edge : source.edges()) {
            String site = siteKey(edge);
            if (site != null && replacedSourceNodes.contains(edge.from())) droppedSourceEdges.add(edge);
            if (site != null) sourceSites.add(site);
            Region region = widestRegionOf(siteOf(edge));
            if (region != null) sourceInRegion.merge(regionKey(region, edge), 1, Integer::sum);
        }
        Map<String, Integer> takenInRegion = new HashMap<>();
        Set<String> rebound = new HashSet<>();
        Set<String> bytecodeSites = new HashSet<>();
        for (Edge edge : bytecode.edges()) {
            String site = siteKey(edge);
            if (site != null) bytecodeSites.add(site);
        }
        for (Edge edge : bytecode.edges()) {
            NodeId from = edge.from();
            UsageSite site = siteOf(edge);
            if (site == null) continue;
            if (added.containsKey(from) || replacedSourceNodes.contains(from)) {
                addedEdges.add(edge);
                continue;
            }
            if (!sourceNodes.containsKey(from)) continue;
            if (!bodilessFiles.isEmpty() && bodilessFiles.contains(sourceFileOf(from))) {
                addedEdges.add(marked(edge));
                continue;
            }
            boolean ontoAdded;
            if (edge instanceof Edge.Invokes e) ontoAdded = added.containsKey(e.to());
            else if (edge instanceof Edge.Accesses e) ontoAdded = added.containsKey(e.to());
            else ontoAdded = ((Edge.UsesType) edge).to() instanceof TypeRef.Named named && added.containsKey(named.type());
            Region region = widestRegionOf(site);
            if (!ontoAdded && region == null) continue;
            if (region != null) {
                String counted = regionKey(region, edge);
                if (takenInRegion.merge(counted, 1, Integer::sum) <= sourceInRegion.getOrDefault(counted, 0)) continue;
            } else if (sourceSites.contains(siteKey(edge))) {
                continue;
            }
            addedEdges.add(marked(edge));
            addedLines.computeIfAbsent(site.location().file(), k -> new TreeSet<>()).add(site.location().startLine());
            if (ontoAdded && edge instanceof Edge.Invokes call) rebound.add(call.from() + " " + key(site.location()) + " " + nameAndArity(call.to()));
        }
        for (Edge edge : source.edges()) {
            if (!(edge instanceof Edge.Invokes call) || added.containsKey(call.to()) || bytecodeSites.contains(siteKey(edge))) continue;
            if (rebound.contains(call.from() + " " + key(call.site().location()) + " " + nameAndArity(call.to()))) droppedSourceEdges.add(edge);
        }
    }

    private Region widestRegionOf(UsageSite site) {
        if (site == null) return null;
        Region widest = null;
        for (Region region : unboundRegions) {
            if (region.holds(site.location()) && (widest == null || region.end() - region.start() > widest.end() - widest.start())) widest = region;
        }
        return widest;
    }

    private static String regionKey(Region region, Edge edge) {
        String site = siteKey(edge);
        return region + " " + site.substring(0, site.lastIndexOf(' '));
    }

    private static String nameAndArity(NodeId member) {
        String path = member.canonicalPath();
        String signature = path.substring(path.indexOf('#') + 1);
        int open = signature.indexOf('(');
        String name = signature.substring(0, open);
        int tick = name.indexOf('`');
        if (tick >= 0) name = name.substring(0, tick);
        return name + "/" + arity(signature.substring(open + 1, signature.lastIndexOf(')')));
    }

    private static int arity(String parameters) {
        int arity = 0;
        int depth = 0;
        for (int i = 0; i < parameters.length(); i++) {
            char c = parameters.charAt(i);
            if (c == '[' || c == '<') depth++;
            else if (c == ']' || c == '>') depth--;
            else if (c == ',' && depth == 0) arity++;
        }
        return parameters.isBlank() ? arity : arity + 1;
    }

    private static Edge marked(Edge edge) {
        if (edge instanceof Edge.Invokes e) return new Edge.Invokes(e.from(), e.to(), e.typeArguments(), marked(e.site()), e.invocationKind(), e.receiver());
        if (edge instanceof Edge.Accesses e) return new Edge.Accesses(e.from(), e.to(), e.access(), marked(e.site()), e.receiver());
        if (edge instanceof Edge.UsesType e) return new Edge.UsesType(e.from(), e.to(), e.role(), marked(e.site()));
        return edge;
    }

    private static UsageSite marked(UsageSite site) {
        return new UsageSite(site.location(), site.viaClosure(), withEngine(site.languageSpecific()));
    }

    private static UsageSite siteOf(Edge edge) {
        if (edge instanceof Edge.Invokes e) return e.site();
        if (edge instanceof Edge.Accesses e) return e.site();
        if (edge instanceof Edge.UsesType e) return e.site();
        return null;
    }

    private static String siteKey(Edge edge) {
        if (edge instanceof Edge.Invokes e) return "I " + e.from() + " " + e.to() + " " + key(e.site().location());
        if (edge instanceof Edge.Accesses e) return "A " + e.from() + " " + e.to() + " " + key(e.site().location());
        if (edge instanceof Edge.UsesType e) return "U " + e.from() + " " + e.role().id() + " " + e.to().canonical() + " " + key(e.site().location());
        return null;
    }

    private static String key(SourceSpan location) {
        return location == null ? "" : location.file() + ":" + location.startLine();
    }

    private void addStubs() {
        Map<NodeId, List<Edge>> baseEdges = new LinkedHashMap<>();
        for (Edge edge : bytecode.edges()) {
            if ((edge instanceof Edge.Extends || edge instanceof Edge.Implements) && bytecodeStubs.containsKey(edge.from())) {
                baseEdges.computeIfAbsent(edge.from(), k -> new ArrayList<>()).add(edge);
            }
        }
        Deque<NodeId> work = new ArrayDeque<>();
        for (DeclarationNode node : added.values()) referencedBy(node, work::add);
        for (NodeId id : replacedSourceNodes) referencedBy(reconciled.get(id), work::add);
        for (Edge edge : addedEdges) referencedBy(edge, work::add);
        while (!work.isEmpty()) {
            NodeId id = work.pop();
            if (sourceNodes.containsKey(id) || added.containsKey(id) || sourceStubs.containsKey(id) || addedStubs.containsKey(id)) continue;
            StubNode stub = bytecodeStubs.get(id);
            if (stub == null) continue;
            addedStubs.put(id, stub);
            NodeId container = containerOf(id);
            if (container != null) work.add(container);
            for (Edge edge : baseEdges.getOrDefault(id, List.of())) {
                addedEdges.add(edge);
                referencedBy(edge, work::add);
            }
        }
    }

    private static NodeId containerOf(NodeId id) {
        String path = id.canonicalPath();
        switch (id.kind()) {
            case METHOD, FIELD, PROPERTY -> {
                return declaringType(id);
            }
            case TYPE -> {
                int nested = path.lastIndexOf('+');
                if (nested >= 0) return NodeId.of(NodeKindLetter.TYPE, path.substring(0, nested));
                int dot = path.lastIndexOf('.');
                return dot < 0 ? null : NodeId.of(NodeKindLetter.NAMESPACE, path.substring(0, dot));
            }
            case NAMESPACE -> {
                int dot = path.lastIndexOf('.');
                return dot < 0 ? null : NodeId.of(NodeKindLetter.NAMESPACE, path.substring(0, dot));
            }
            default -> {
                return null;
            }
        }
    }

    private static NodeId declaringType(NodeId member) {
        return MergeInputs.declaringType(member);
    }

    private static void register(StubRegistry registry, StubNode stub) {
        switch (stub.kind()) {
            case NAMESPACE -> registry.namespaceChain(stub.id().canonicalPath(), stub.artifact());
            case TYPE -> registry.type(stub.id(), stub.name(), stub.typeKind(), stub.artifact());
            default -> registry.member(stub.id(), stub.kind(), stub.name(), stub.artifact());
        }
    }

    private static void referencedBy(DeclarationNode node, Consumer<NodeId> out) {
        for (Annotation annotation : node.annotations()) referencedBy(annotation.type(), out);
        if (node instanceof TypeNode t) {
            referencedBy(t.typeParameters(), out);
            referencedBy(t.underlyingType(), out);
            referencedBy(t.aliasOf(), out);
            if (t.delegateSignature() != null) referencedBy(t.delegateSignature(), out);
        } else if (node instanceof MethodNode m) {
            referencedBy(m.typeParameters(), out);
            referencedBy(m.signature(), out);
            referencedBy(m.extensionReceiver(), out);
        } else if (node instanceof FieldNode f) {
            referencedBy(f.type(), out);
        } else if (node instanceof PropertyNode p) {
            referencedBy(p.type(), out);
            for (Parameter parameter : p.parameters()) referencedBy(parameter, out);
        }
    }

    private static void referencedBy(Edge edge, Consumer<NodeId> out) {
        if (edge instanceof Edge.Contains e) out.accept(e.to());
        else if (edge instanceof Edge.Extends e) referencedBy(e.to(), out);
        else if (edge instanceof Edge.Implements e) referencedBy(e.to(), out);
        else if (edge instanceof Edge.Overrides e) out.accept(e.to());
        else if (edge instanceof Edge.ImplementsMember e) {
            out.accept(e.to());
            out.accept(e.declaredOn());
            referencedBy(e.interfaceType(), out);
        } else if (edge instanceof Edge.Invokes e) {
            out.accept(e.to());
            for (TypeRef argument : e.typeArguments()) referencedBy(argument, out);
        } else if (edge instanceof Edge.Accesses e) out.accept(e.to());
        else if (edge instanceof Edge.UsesType e) referencedBy(e.to(), out);
    }

    private static void referencedBy(List<TypeParameter> parameters, Consumer<NodeId> out) {
        for (TypeParameter parameter : parameters) {
            for (Annotation annotation : parameter.annotations()) referencedBy(annotation.type(), out);
            for (TypeParameterConstraint constraint : parameter.constraints()) {
                if (constraint instanceof TypeParameterConstraint.TypeConstraint t) referencedBy(t.type(), out);
            }
        }
    }

    private static void referencedBy(Signature signature, Consumer<NodeId> out) {
        for (Parameter parameter : signature.parameters()) referencedBy(parameter, out);
        referencedBy(signature.returnType(), out);
        for (Annotation annotation : signature.returnAnnotations()) referencedBy(annotation.type(), out);
    }

    private static void referencedBy(Parameter parameter, Consumer<NodeId> out) {
        referencedBy(parameter.type(), out);
        for (Annotation annotation : parameter.annotations()) referencedBy(annotation.type(), out);
    }

    private static void referencedBy(TypeRef type, Consumer<NodeId> out) {
        if (type instanceof TypeRef.Named named) {
            out.accept(named.type());
            for (TypeRef argument : named.typeArguments()) referencedBy(argument, out);
        } else if (type instanceof TypeRef.TypeParameterRef ref) {
            out.accept(ref.owner());
        } else if (type instanceof TypeRef.Array array) {
            referencedBy(array.element(), out);
        } else if (type instanceof TypeRef.Union union) {
            for (TypeRef member : union.members()) referencedBy(member, out);
        } else if (type instanceof TypeRef.Intersection intersection) {
            for (TypeRef member : intersection.members()) referencedBy(member, out);
        } else if (type instanceof TypeRef.Function function) {
            referencedBy(function.signature(), out);
        } else if (type instanceof TypeRef.Pointer pointer) {
            referencedBy(pointer.pointee(), out);
        } else if (type instanceof TypeRef.Tuple tuple) {
            for (TypeRef.TupleElement element : tuple.elements()) referencedBy(element.type(), out);
        } else if (type instanceof TypeRef.Structural structural) {
            for (TypeRef.StructuralMember member : structural.members()) referencedBy(member.type(), out);
        }
    }

    private List<Diagnostic> diagnostics() {
        Map<String, TreeSet<Integer>> siteLines = new HashMap<>();
        for (Edge edge : source.edges()) addSiteLine(siteLines, siteOf(edge));
        for (Edge edge : addedEdges) addSiteLine(siteLines, siteOf(edge));
        Set<String> resolvedPositions = new HashSet<>();
        for (Diagnostic diagnostic : source.diagnostics()) {
            if (Diagnostics.UNBOUND_SITE.equals(diagnostic.code()) && unboundResolved(diagnostic.location(), siteLines)) resolvedPositions.add(position(diagnostic.location()));
        }
        List<Diagnostic> diagnostics = new ArrayList<>();
        for (Diagnostic diagnostic : source.diagnostics()) {
            SourceSpan location = diagnostic.location();
            if (isDroppedFile(diagnostic) && recoveredFiles.contains(location.file())) {
                diagnostics.add(recovered(diagnostic));
                continue;
            }
            if (isBodilessFile(diagnostic) && refilledFiles.contains(location.file())) {
                diagnostics.add(refilled(diagnostic));
                continue;
            }
            boolean resolved = location != null && (resolvedPositions.contains(position(location)) || gainedEdge(location) || namesAddedType(diagnostic)
                    || implementedByAddedMember(diagnostic));
            if (!resolved) diagnostics.add(diagnostic);
        }
        for (Diagnostic diagnostic : bytecode.diagnostics()) {
            if (diagnostic.location() != null || reportedBySource(diagnostic)) continue;
            Diagnostic kept = Diagnostics.MODULE_NOT_PARSED.equals(diagnostic.code()) ? bytecodeUnavailable(diagnostic)
                    : Diagnostics.CLASSES_MISSING.equals(diagnostic.code()) ? classesMissing(diagnostic) : diagnostic;
            if (!diagnostics.contains(kept)) diagnostics.add(kept);
        }
        return diagnostics;
    }

    private boolean reportedBySource(Diagnostic diagnostic) {
        if (!Diagnostics.DUPLICATE_ID.equals(diagnostic.code())) return false;
        String id = duplicatedId(diagnostic);
        return id != null && source.diagnostics().stream().anyMatch(d -> Diagnostics.DUPLICATE_ID.equals(d.code()) && id.equals(duplicatedId(d)));
    }

    private static String duplicatedId(Diagnostic diagnostic) {
        String prefix = "Declared twice: ";
        String message = diagnostic.message();
        int end = message.indexOf(", by ");
        return message.startsWith(prefix) && end > prefix.length() ? message.substring(prefix.length(), end) : null;
    }

    private static Diagnostic recovered(Diagnostic dropped) {
        return Diagnostics.warning(Diagnostics.FILE_NOT_PARSED, "The declarations of " + dropped.location().file()
                + " could not be parsed from the sources, so its types are taken from the class files: " + cause(dropped), dropped.location());
    }

    private static Diagnostic refilled(Diagnostic dropped) {
        return Diagnostics.warning(Diagnostics.FILE_NOT_PARSED, "The bodies of " + dropped.location().file()
                + " could not be parsed from the sources, so their calls, accesses and type uses are taken from the class files: " + cause(dropped), dropped.location());
    }

    private static String cause(Diagnostic dropped) {
        String message = dropped.message();
        int cause = message.indexOf(": ");
        return cause < 0 ? message : message.substring(cause + 2);
    }

    private static Diagnostic classesMissing(Diagnostic missing) {
        return Diagnostics.warning(Diagnostics.CLASSES_MISSING, "The hybrid model is the source model, without the members an annotation processor generated: "
                + missing.message());
    }

    private static Diagnostic bytecodeUnavailable(Diagnostic failure) {
        return Diagnostics.warning(Diagnostics.BYTECODE_UNAVAILABLE, "The class files could not be read, so the hybrid model is the source model, without the members an annotation processor generated. "
                + failure.message());
    }

    private boolean unboundResolved(SourceSpan location, Map<String, TreeSet<Integer>> siteLines) {
        if (location == null) return false;
        if (gainedEdge(location)) return true;
        SourceSpan declaration = innermostDeclarationHolding(location);
        Integer statementLine = siteLines.getOrDefault(location.file(), new TreeSet<>()).lower(location.startLine());
        if (statementLine == null || declaration == null || statementLine < declaration.startLine()) return false;
        return addedLines.getOrDefault(location.file(), new TreeSet<>()).contains(statementLine);
    }

    private boolean gainedEdge(SourceSpan location) {
        Integer line = addedLines.getOrDefault(location.file(), new TreeSet<>()).ceiling(location.startLine());
        return line != null && line <= Math.max(location.startLine(), location.endLine());
    }

    private SourceSpan innermostDeclarationHolding(SourceSpan location) {
        SourceSpan innermost = null;
        for (DeclarationNode node : source.nodes()) {
            if (!(node instanceof MethodNode) && !(node instanceof FieldNode)) continue;
            for (SourceSpan span : node.locations()) {
                if (!span.file().equals(location.file()) || span.startLine() > location.startLine() || span.endLine() < location.startLine()) continue;
                if (innermost == null || span.endLine() - span.startLine() < innermost.endLine() - innermost.startLine()) innermost = span;
            }
        }
        return innermost;
    }

    private static final Pattern MISSING_CLASS = Pattern.compile("symbol: +class (\\S+)");
    private static final Pattern MISSING_CLASS_OWNER = Pattern.compile("location: +(?:class|interface) (\\S+)");

    private boolean namesAddedType(Diagnostic diagnostic) {
        if (!diagnostic.code().startsWith("compiler.err.cant.resolve")) return false;
        Matcher symbol = MISSING_CLASS.matcher(diagnostic.message());
        if (!symbol.find()) return false;
        Matcher owner = MISSING_CLASS_OWNER.matcher(diagnostic.message());
        String name = owner.find() ? owner.group(1) + "." + symbol.group(1) : symbol.group(1);
        for (NodeId id : added.keySet()) {
            if (id.kind() != NodeKindLetter.TYPE) continue;
            String dotted = dottedName(id);
            if (dotted.equals(name) || dotted.endsWith("." + name)) return true;
        }
        return false;
    }

    private static final Pattern MISSING_OVERRIDE = Pattern.compile("^(\\S+) is not abstract and does not override abstract method ([^(\\s]+)\\(([^)]*)\\) in \\S+$");

    private boolean implementedByAddedMember(Diagnostic diagnostic) {
        if (!"compiler.err.does.not.override.abstract".equals(diagnostic.code())) return false;
        Matcher missing = MISSING_OVERRIDE.matcher(diagnostic.message());
        if (!missing.find()) return false;
        String method = missing.group(2) + "/" + arity(missing.group(3));
        for (NodeId id : added.keySet()) {
            if (id.kind() != NodeKindLetter.METHOD || !nameAndArity(id).equals(method)) continue;
            if (dottedName(declaringType(id)).equals(missing.group(1))) return true;
        }
        return false;
    }

    private static String dottedName(NodeId type) {
        return type.canonicalPath().replace('+', '.').replaceAll("`\\d+", "");
    }

    private static String position(SourceSpan location) {
        return location.file() + ":" + location.startLine() + ":" + location.startColumn();
    }

    private static void addSiteLine(Map<String, TreeSet<Integer>> siteLines, UsageSite site) {
        if (site == null || site.location() == null) return;
        siteLines.computeIfAbsent(site.location().file(), k -> new TreeSet<>()).add(site.location().startLine());
    }

    private static LanguageBag withProcessorModified(LanguageBag bag) {
        Map<String, Object> entries = new LinkedHashMap<>(bag.entries());
        entries.put(PROCESSOR_MODIFIED_KEY, true);
        return LanguageBag.of(entries);
    }

    private static LanguageBag withEngine(LanguageBag bag) {
        Map<String, Object> entries = new LinkedHashMap<>(bag.entries());
        entries.put(ENGINE_KEY, EngineKind.BYTECODE.id());
        return LanguageBag.of(entries);
    }
}
