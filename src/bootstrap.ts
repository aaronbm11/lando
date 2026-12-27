import type { Express } from 'express';
import { createApp } from './app';
import { SelectTarget } from './radar/application/select-target';
import { ProtocolRegistry } from './radar/domain/protocol-registry';
import { TARGETING_PROTOCOLS } from './radar/domain/protocols';
import { TargetSelector } from './radar/domain/target-selector';
import { createRadarRouter } from './radar/infrastructure/radar-router';

export function bootstrap(): Express {
  const selectTarget = new SelectTarget(
    new ProtocolRegistry(TARGETING_PROTOCOLS),
    new TargetSelector(),
  );

  return createApp({ routers: [createRadarRouter(selectTarget)] });
}
