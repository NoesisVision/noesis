import type { Handler } from '#backend/app/handler';
import type { SystemModel } from '#backend/app/system-model/system-model';

export type ScanSystemModelHandler = Handler<void, SystemModel>;
