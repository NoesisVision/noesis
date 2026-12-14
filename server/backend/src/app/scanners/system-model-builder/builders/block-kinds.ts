import {
  BUILDING_BLOCK_PURPOSES,
  type BuildingBlockKind,
  type ScannedBuildingBlock,
  type TypeId,
} from '#backend/app/system-model/system-model';

/** Which blocks of a scan are data and which do work, by id. */
export class BlockKinds {
  private readonly blocks: ReadonlyMap<string, ScannedBuildingBlock>;

  constructor(blocks: readonly ScannedBuildingBlock[]) {
    this.blocks = new Map(blocks.map((block) => [block.id, block]));
  }

  isData(id: TypeId): boolean {
    return this.purposeOf(id) === 'data';
  }

  isWorker(id: TypeId): boolean {
    return this.purposeOf(id) === 'work';
  }

  kindOf(id: TypeId): BuildingBlockKind | null {
    return this.blocks.get(id)?.type ?? null;
  }

  private purposeOf(id: TypeId): 'data' | 'work' | null {
    const block = this.blocks.get(id);
    return block === undefined ? null : BUILDING_BLOCK_PURPOSES[block.type];
  }
}
