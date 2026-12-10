import { ElementName } from '#backend/app/element-id';
import type { SourceLocation } from '#backend/app/system-model/system-model';
import type { TypeNode } from '../../code-parsers/code-model';
import {
  type CodeArtifact,
  type CodeIndex,
  type Enclosing,
  enclosingOf,
} from '../code/code-index';
import type { Diagnostics } from '../shared/diagnostics';
import {
  artifactLocation,
  locationOrNull,
  locationOrUnknown,
} from '../shared/source-location';

export interface PlacedLayer {
  readonly name: ElementName;
  /** Where the first annotation that names the layer and takes effect is, in scan order. */
  readonly source: SourceLocation;
}

interface NamespaceLayer {
  readonly layer: PlacedLayer;
  readonly declaredBy: TypeNode;
}

export class LayerPlacement {
  private readonly code: CodeIndex;
  private readonly diagnostics: Diagnostics;
  private readonly layers = new Map<ElementName, PlacedLayer>();
  private readonly direct = new Map<TypeNode, PlacedLayer>();
  private readonly byNamespace = new Map<
    CodeArtifact,
    Map<string, NamespaceLayer>
  >();
  private readonly byArtifact = new Map<CodeArtifact, PlacedLayer>();

  constructor(code: CodeIndex, diagnostics: Diagnostics) {
    this.code = code;
    this.diagnostics = diagnostics;
    for (const artifact of code.artifacts()) {
      this.readArtifact(artifact);
      for (const type of code.typesOf(artifact)) this.readType(type);
    }
  }

  placedLayerOf(type: TypeNode): PlacedLayer | null {
    const enclosing = enclosingOf(this.code, type);
    const artifact = this.code.artifactOf(type);
    return (
      this.directLayerOf(type, enclosing) ??
      this.namespaceLayerOf(artifact, enclosing) ??
      this.byArtifact.get(artifact) ??
      null
    );
  }

  private directLayerOf(
    type: TypeNode,
    { types }: Enclosing,
  ): PlacedLayer | null {
    for (const candidate of [type, ...types.toReversed()]) {
      const layer = this.direct.get(candidate);
      if (layer !== undefined) return layer;
    }
    return null;
  }

  private namespaceLayerOf(
    artifact: CodeArtifact,
    { namespace }: Enclosing,
  ): PlacedLayer | null {
    const ofNamespaces = this.byNamespace.get(artifact);
    if (ofNamespaces === undefined) return null;
    for (
      let current = namespace;
      current !== null;
      current = parentNamespaceOf(current)
    ) {
      const found = ofNamespaces.get(current);
      if (found !== undefined) return found.layer;
    }
    return null;
  }

  private readArtifact(artifact: CodeArtifact): void {
    if (artifact.layer === null) return;
    const source = artifactLocation(artifact.rootDirectory);
    const name = this.nameOf(artifact.layer, artifact.id, source);
    if (name === null) return;
    this.byArtifact.set(artifact, this.layerNamed(name, source));
  }

  private readType(type: TypeNode): void {
    const declared = this.code.layerOf(type);
    if (declared === null) return;
    if (declared.scope === 'namespace' && this.code.isNested(type)) {
      this.diagnostics.warning(
        `${type.id}: Layer("${declared.name}", ApplyOnNamespace) on a nested type is ignored`,
        type,
      );
      return;
    }
    const name = this.nameOf(declared.name, type.id, locationOrNull(type));
    if (name === null) return;
    if (declared.scope === 'namespace') this.readNamespaceLayer(type, name);
    else this.direct.set(type, this.layerNamed(name, locationOrUnknown(type)));
  }

  private readNamespaceLayer(type: TypeNode, name: ElementName): void {
    const { namespace } = enclosingOf(this.code, type);
    if (namespace === null) {
      this.diagnostics.info(
        `${type.id} names the layer "${name}" for the global namespace, which no layer reaches; ignored`,
        type,
      );
      return;
    }
    const artifact = this.code.artifactOf(type);
    const ofNamespaces =
      this.byNamespace.get(artifact) ?? new Map<string, NamespaceLayer>();
    this.byNamespace.set(artifact, ofNamespaces);
    const first = ofNamespaces.get(namespace);
    if (first === undefined) {
      ofNamespaces.set(namespace, {
        layer: this.layerNamed(name, locationOrUnknown(type)),
        declaredBy: type,
      });
    } else if (first.layer.name !== name) {
      this.diagnostics.info(
        `${type.id} names the layer "${name}" for the namespace ${namespace}, which has the layer "${first.layer.name}" of ${first.declaredBy.id}, which came first; ignored`,
        type,
      );
    }
  }

  private nameOf(
    layer: string,
    declarer: string,
    source: SourceLocation | null,
  ): ElementName | null {
    const name = ElementName.safeParse(layer);
    if (name.success) return name.data;
    this.diagnostics.infoAt(
      `${declarer}: the layer name "${layer}" is no element name (padded, or with '.' or '|'); ignored`,
      source,
    );
    return null;
  }

  private layerNamed(name: ElementName, source: SourceLocation): PlacedLayer {
    const known = this.layers.get(name);
    if (known !== undefined) return known;
    const layer: PlacedLayer = { name, source };
    this.layers.set(name, layer);
    return layer;
  }
}

function parentNamespaceOf(namespace: string): string | null {
  const dot = namespace.lastIndexOf('.');
  return dot === -1 ? null : namespace.slice(0, dot);
}
