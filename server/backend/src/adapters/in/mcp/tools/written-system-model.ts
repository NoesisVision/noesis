import type { CallToolResult } from '@modelcontextprotocol/server';
import type {
  SessionFiles,
  WorkingFileName,
} from '#backend/adapters/in/mcp/session-files';
import { SystemModel } from '#backend/app/system-model/system-model';
import { success } from '../tool-result';

export function writtenSystemModel(
  files: SessionFiles,
  name: WorkingFileName,
  model: SystemModel,
): CallToolResult {
  const workingFile = files.write(name, SystemModel, model);
  return success(`${summary(model)} Written to ${workingFile}.`, {
    scannedAt: model.scanned_at,
    workingFile,
  });
}

function summary(model: SystemModel): string {
  return `System model ${model.name} (${model.id}), scanned at ${model.scanned_at}: ${model.modules.length} modules, ${model.buildingBlocks.length} building blocks, ${model.behaviors.length} behaviors.`;
}
