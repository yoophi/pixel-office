import type * as Phaser from 'phaser';
import { isOccupiedByOtherAgent } from '@pixel-office/core/agentOccupancy';
import type { AgentId, AgentStatus, GridPoint } from '@pixel-office/core';
import { gameBus, type AgentSyncController } from '../../bridge/index.js';
import { Character, CHARACTER_COUNT } from '../entities/Character.js';
import { playMatrixDespawnEffect, playMatrixSpawnEffect } from '../effects/MatrixEffect.js';
import type { PathNode } from './PathfindingSystem.js';
import type { SeatAssignmentSystem } from './SeatAssignmentSystem.js';
import type { SocialSystem } from './SocialSystem.js';

const TARGET_TILE_SIZE = 16;
const MOVE_STEP_DURATION_MS = 220;
const REPLAN_DELAY_MS = 360;

export interface OfficeSceneAgentControllerConfig {
  scene: Phaser.Scene;
  characters: Map<AgentId, Character>;
  agentTiles: Map<AgentId, GridPoint>;
  reservedTiles: Map<AgentId, GridPoint>;
  characterDepth: number;
  movementTokens: Map<AgentId, number>;
  seatAssignment: SeatAssignmentSystem;
  socialSystem: SocialSystem;
  findPathAvoidingAgents(agentId: AgentId, start: GridPoint, goal: GridPoint): PathNode[];
  isActive(): boolean;
  autoAssignSeats?: boolean;
  findSpawnPoint?(agentId: AgentId, preferred: GridPoint): GridPoint | undefined;
}

export function createOfficeSceneAgentController(config: OfficeSceneAgentControllerConfig): AgentSyncController {
  return {
    upsertAgent(agent) {
      if (!config.isActive()) return;
      let position = agent.position ?? { x: 3, y: 3 };
      const existing = config.characters.get(agent.id);
      if (existing) {
        ensureCharacterVisible(existing);
        existing.setDirection(agent.direction ?? existing.direction);
        existing.setStatus(toCharacterStatus(agent.status));
        const current = config.agentTiles.get(agent.id);
        if (agent.position && current && (position.x !== current.x || position.y !== current.y)) {
          moveAgentToPoint(config, agent.id, position, toCharacterStatus(agent.status));
        }
        return;
      }

      if (config.findSpawnPoint) {
        const spawn = config.findSpawnPoint(agent.id, position);
        if (!spawn) return;
        position = spawn;
      } else if (isOccupiedByOtherAgent(config.agentTiles, config.reservedTiles, agent.id, position)) return;

      const character = new Character(config.scene, {
        id: agent.id,
        textureKey: getCharacterTextureKey(agent.id),
        x: tileCenter(position.x),
        y: tileBottom(position.y),
        direction: agent.direction ?? 'south',
        status: toCharacterStatus(agent.status),
      });
      updateCharacterDepth(character, config.characterDepth);
      playMatrixSpawnEffect(config.scene, character.sprite);
      ensureCharacterVisible(character);
      config.characters.set(agent.id, character);
      config.agentTiles.set(agent.id, position);

      const seat = config.autoAssignSeats ? config.seatAssignment.assignSeat(agent.id, agent.seatId) : undefined;
      if (seat) {
        moveAgentToPoint(config, agent.id, seat.position, toCharacterStatus(agent.status));
      }
    },
    removeAgent(agentId) {
      if (!config.isActive()) return;
      config.movementTokens.set(agentId, (config.movementTokens.get(agentId) ?? 0) + 1);
      const character = config.characters.get(agentId);
      if (character) {
        stopCharacterTweens(config.scene, character);
        playMatrixDespawnEffect(config.scene, character.sprite, () => character.destroy());
      }
      config.characters.delete(agentId);
      config.agentTiles.delete(agentId);
      config.reservedTiles.delete(agentId);
      config.seatAssignment.releaseAgent(agentId);
    },
    setAgentStatus(agentId, status) {
      if (!config.isActive()) return;
      config.characters.get(agentId)?.setStatus(toCharacterStatus(status));
    },
    moveAgent(agentId, destination, finalDirection) {
      if (!config.isActive()) return;
      const character = config.characters.get(agentId);
      const start = config.agentTiles.get(agentId);
      if (!character || !start) return;

      const token = (config.movementTokens.get(agentId) ?? 0) + 1;
      config.movementTokens.set(agentId, token);
      moveAgentWithReplanning(config, agentId, destination, token, () => {
        if (finalDirection) {
          character.setDirection(finalDirection);
        }
      });
    },
    assignSeat(agentId, seatId) {
      if (!config.isActive()) return;
      const seat = config.seatAssignment.assignSeat(agentId, seatId ?? undefined);
      if (!seat) return;
      moveAgentToPoint(config, agentId, seat.position, 'typing');
    },
    showSpeech(agentId, message, durationMs) {
      if (!config.isActive()) return;
      const character = config.characters.get(agentId);
      if (!character) return;
      config.socialSystem.showSpeech(character.sprite, message, durationMs);
    },
  };
}

function moveAgentToPoint(
  config: OfficeSceneAgentControllerConfig,
  agentId: AgentId,
  destination: GridPoint,
  finalStatus: Character['status'],
) {
  const character = config.characters.get(agentId);
  const start = config.agentTiles.get(agentId);
  if (!character || !start) return;

  const token = (config.movementTokens.get(agentId) ?? 0) + 1;
  config.movementTokens.set(agentId, token);
  moveAgentWithReplanning(config, agentId, destination, token, () => {
    character.setStatus(finalStatus);
  });
}

function moveAgentWithReplanning(
  config: OfficeSceneAgentControllerConfig,
  agentId: AgentId,
  destination: GridPoint,
  token: number,
  onComplete?: () => void,
) {
  if (!config.isActive() || config.movementTokens.get(agentId) !== token) return;
  const character = config.characters.get(agentId);
  const current = config.agentTiles.get(agentId);
  if (!character || !current) return;

  // 이동 중에는 출발·도착 타일을 모두 유지하고 현재 걸음이 끝난 뒤 새 요청을 처리한다.
  if (config.reservedTiles.has(agentId)) {
    config.scene.time.delayedCall(REPLAN_DELAY_MS, () =>
      moveAgentWithReplanning(config, agentId, destination, token, onComplete),
    );
    return;
  }

  if (current.x === destination.x && current.y === destination.y) {
    character.setStatus('idle');
    updateCharacterDepth(character, config.characterDepth);
    gameBus.emit('agent:move-complete', { agentId, destination, completedAt: Date.now() });
    onComplete?.();
    return;
  }

  const path = config.findPathAvoidingAgents(agentId, current, destination);
  const next = path[0];
  if (!next || isOccupiedByOtherAgent(config.agentTiles, config.reservedTiles, agentId, next)) {
    character.setStatus('idle');
    config.scene.time.delayedCall(REPLAN_DELAY_MS, () =>
      moveAgentWithReplanning(config, agentId, destination, token, onComplete),
    );
    return;
  }

  stopCharacterTweens(config.scene, character);
  config.reservedTiles.set(agentId, next);
  config.scene.tweens.add({
    targets: character.sprite,
    x: tileCenter(next.x),
    y: tileBottom(next.y),
    duration: MOVE_STEP_DURATION_MS,
    onStart: () => {
      character.setDirection(next.direction);
      character.setStatus('walking');
      updateCharacterDepth(character, config.characterDepth);
    },
    onUpdate: () => updateCharacterDepth(character, config.characterDepth),
    onComplete: () => {
      if (!config.isActive() || config.characters.get(agentId) !== character) return;
      config.agentTiles.set(agentId, next);
      config.reservedTiles.delete(agentId);
      updateCharacterDepth(character, config.characterDepth);
      character.setStatus('idle');
      moveAgentWithReplanning(config, agentId, destination, token, onComplete);
    },
  });
}

function toCharacterStatus(status: AgentStatus): Character['status'] {
  if (status === 'walking') return 'walking';
  if (status === 'typing') return 'typing';
  if (status === 'sitting') return 'sitting';
  return 'idle';
}

function ensureCharacterVisible(character: Character) {
  character.sprite.setVisible(true);
  character.sprite.setAlpha(1);
  character.sprite.setTint(0xffffff);
}

function getCharacterTextureKey(agentId: AgentId) {
  let hash = 0;

  for (let index = 0; index < agentId.length; index += 1) {
    hash = (hash * 31 + agentId.charCodeAt(index)) >>> 0;
  }

  return `character:${hash % CHARACTER_COUNT}`;
}

function stopCharacterTweens(scene: Phaser.Scene, character: Character) {
  if (!character.sprite.scene) return;
  scene.tweens.killTweensOf(character.sprite);
}

function tileCenter(tile: number) {
  return tile * TARGET_TILE_SIZE + TARGET_TILE_SIZE / 2;
}

function tileBottom(tile: number) {
  return (tile + 1) * TARGET_TILE_SIZE;
}

function updateCharacterDepth(character: Character, baseDepth: number) {
  character.setDepth(baseDepth + character.sprite.y / 10000);
}

