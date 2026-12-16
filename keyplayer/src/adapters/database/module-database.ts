import type { DatabaseExecutor } from '../../ports.js';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export interface KeyPlayerDatabaseModule {
  execute(connection: string, sql: string): Promise<unknown[]>;
}

/** Loads a database adapter by module name so the runner does not depend on a vendor driver. */
export class ModuleDatabaseExecutor implements DatabaseExecutor {
  private loaded?: Promise<KeyPlayerDatabaseModule>;
  constructor(private readonly moduleName: string) {}

  async execute(connection: string, sql: string): Promise<unknown[]> {
    const resolved = this.moduleName.startsWith('.') || path.isAbsolute(this.moduleName)
      ? pathToFileURL(path.resolve(this.moduleName)).href : this.moduleName;
    this.loaded ??= import(resolved).then((module) => {
      const adapter = (module.default ?? module.keyplayerDatabase ?? module) as KeyPlayerDatabaseModule;
      if (typeof adapter.execute !== 'function') throw new Error(`Database module ${this.moduleName} must export execute(connection, sql).`);
      return adapter;
    });
    return (await this.loaded).execute(connection, sql);
  }
}
