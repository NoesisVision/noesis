import type { BuildingBlockId } from '#backend/app/element-id';
import {
  BUILDING_BLOCK_PURPOSES,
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
    return this.workerOf(id) !== null;
  }

  /** The id as a block's, when it is a block that does work. */
  workerOf(id: TypeId): BuildingBlockId | null {
    const block = this.blocks.get(id);
    if (block === undefined) return null;
    return BUILDING_BLOCK_PURPOSES[block.type] === 'work' ? block.id : null;
  }

  private purposeOf(id: TypeId): 'data' | 'work' | null {
    const block = this.blocks.get(id);
    return block === undefined ? null : BUILDING_BLOCK_PURPOSES[block.type];
  }
}
