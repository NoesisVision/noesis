import { ActorId } from '#backend/app/element-id';
import type { ScannedActor } from '#backend/app/system-model/system-model';
import type { BuildContext } from './build-context';
import { namedSpecElementsOf, type SpecElements } from './spec-element';

export type Actors = SpecElements<ActorId, ScannedActor>;

/** A field of a spec that declares an actor: `actor|<name>`. */
export function actorsOf(context: BuildContext): Actors {
  return namedSpecElementsOf(
    (specs) => specs.actors,
    (name) => ActorId.of(name),
    'actor',
    context,
  );
}
