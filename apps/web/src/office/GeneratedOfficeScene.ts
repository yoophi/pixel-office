import * as Phaser from 'phaser';
import type { Agent, GridPoint, Seat } from '@pixel-office/core';
import { isOccupiedByOtherAgent } from '@pixel-office/core/agentOccupancy';
import { generateOfficeLayout, getBlockedTiles, getTile, isWalkable, layoutToDrawInstances, tileKey, TileType, type FurnitureCatalog, type GeneratedOffice } from '@pixel-office/core/pixelAgents';
import { gameBus, startAgentSync } from '@pixel-office/engine/events';
import { Character, preloadCharacterAssets } from '@pixel-office/engine/character';
import { ensureFloorTexture, ensureWallTexture, furnitureTextureKey, preloadPixelAgentsAssets, WALL_PIECE_HEIGHT } from '@pixel-office/engine/pixel-assets';
import { PathfindingSystem } from '@pixel-office/engine/pathfinding';
import { SeatAssignmentSystem } from '@pixel-office/engine/game/systems/SeatAssignmentSystem';
import { SocialSystem } from '@pixel-office/engine/game/systems/SocialSystem';
import { createOfficeSceneAgentController, type OfficeSceneAgentControllerConfig } from '@pixel-office/engine/movement';

const TILE = 16;
export const OFFICE_SCALE_KEY = 'office:pixelScale';

export class GeneratedOfficeScene extends Phaser.Scene {
  private readonly catalog: FurnitureCatalog;
  private office?: GeneratedOffice;
  private world: Phaser.GameObjects.GameObject[] = [];
  private blocked = new Set<string>();
  private characters = new Map<string, Character>();
  private agents = new Map<string, Agent>();
  private agentTiles = new Map<string, GridPoint>();
  private reservedTiles = new Map<string, GridPoint>();
  private tokens = new Map<string, number>();
  private social?: SocialSystem;
  private config?: OfficeSceneAgentControllerConfig;
  private controller?: ReturnType<typeof createOfficeSceneAgentController>;
  private preview = true;
  private resizeTimer?: Phaser.Time.TimerEvent;
  private stops: Array<() => void> = [];

  constructor(catalog: FurnitureCatalog) {
    super('GeneratedOffice');
    this.catalog = catalog;
  }

  preload() {
    preloadPixelAgentsAssets(this, this.catalog);
    preloadCharacterAssets(this);
  }

  create() {
    this.social = new SocialSystem(this);
    this.relayout();
    this.config = {
      scene: this, characters: this.characters, agentTiles: this.agentTiles,
      reservedTiles: this.reservedTiles, movementTokens: this.tokens, characterDepth: 0,
      seatAssignment: new SeatAssignmentSystem(this.seats()), socialSystem: this.social,
      autoAssignSeats: true, isActive: () => this.sys.isActive(),
      findSpawnPoint: (id, preferred) => this.spawnPoint(id, preferred),
      findPathAvoidingAgents: (id, start, goal) => {
        const layout = this.office!.layout;
        return new PathfindingSystem(layout.cols, layout.rows, point => this.available(id, point)).findPath(start, goal);
      },
    };
    const controller = createOfficeSceneAgentController(this.config);
    const upsert = controller.upsertAgent;
    controller.upsertAgent = (agent) => {
      if (this.preview) {
        this.preview = false;
        this.clearCharacters();
        this.agents.clear();
        this.config!.seatAssignment = new SeatAssignmentSystem(this.seats());
      }
      this.agents.set(agent.id, { ...agent });
      upsert(agent);
    };
    const remove = controller.removeAgent;
    controller.removeAgent = (id) => { this.agents.delete(id); remove(id); };
    const status = controller.setAgentStatus;
    controller.setAgentStatus = (id, value) => {
      const agent = this.agents.get(id);
      if (agent) agent.status = value;
      status(id, value);
    };
    this.controller = controller;
    // 미리보기는 호스트 이벤트와 분리하여 첫 실제 세션에서 모두 제거합니다.
    for (let index = 0; index < 10; index++) {
      const seat = this.seats()[index];
      const position = this.spawnPoint(`preview-${index}`, seat?.position ?? { x: 1, y: this.office!.layout.rows - 1 });
      if (!position) break;
      const agent: Agent = { id: `preview-${index}`, name: '샘플', status: seat ? 'typing' : 'idle', direction: seat ? 'north' : 'south', position, updatedAt: Date.now() };
      this.agents.set(agent.id, agent);
      const character = new Character(this, { id: agent.id, textureKey: `character:${index % 6}`, x: (position.x + .5) * TILE, y: (position.y + 1) * TILE, status: seat ? 'typing' : 'idle', direction: agent.direction });
      this.characters.set(agent.id, character);
      this.agentTiles.set(agent.id, position);
    }
    this.stops.push(startAgentSync(controller));
    this.scale.on(Phaser.Scale.Events.RESIZE, this.scheduleLayout, this);
    this.registry.events.on(`changedata-${OFFICE_SCALE_KEY}`, this.scheduleLayout, this);
    const cleanup = () => {
      this.resizeTimer?.remove();
      this.scale.off(Phaser.Scale.Events.RESIZE, this.scheduleLayout, this);
      this.registry.events.off(`changedata-${OFFICE_SCALE_KEY}`, this.scheduleLayout, this);
      this.stops.splice(0).forEach(stop => stop());
      this.social?.clear();
      this.clearCharacters();
      this.agents.clear();
      this.world = [];
    };
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, cleanup);
    this.events.once(Phaser.Scenes.Events.DESTROY, cleanup);
    // create() 중에는 Phaser가 아직 CREATING 상태여서 controller가 초기 이벤트를 거절합니다.
    this.events.once(Phaser.Scenes.Events.CREATE, () => gameBus.emit('game:ready', { readyAt: Date.now() }));
  }

  private scheduleLayout() {
    this.resizeTimer?.remove();
    this.resizeTimer = this.time.delayedCall(120, () => this.relayout());
  }

  private seats(): Seat[] {
    return this.office?.workstations.map((station, index) => ({
      id: `workstation-${index}`, position: { x: station.seat.col, y: station.seat.row }, facing: station.seat.facing,
    })) ?? [];
  }

  private available(id: string, point: GridPoint) {
    return !!this.office && isWalkable(this.office.layout, this.blocked, point.x, point.y)
      && !isOccupiedByOtherAgent(this.agentTiles, this.reservedTiles, id, point);
  }

  private spawnPoint(id: string, preferred: GridPoint): GridPoint | undefined {
    if (this.available(id, preferred)) return preferred;
    if (!this.office) return;
    const { cols, rows } = this.office.layout;
    for (let y = rows - 1; y >= 2; y--) for (let x = 1; x < cols - 1; x++) {
      if (this.available(id, { x, y })) return { x, y };
    }
  }

  private relayout() {
    const scale = Number(this.registry.get(OFFICE_SCALE_KEY)) || 2;
    const cols = Math.max(12, Math.floor(this.scale.width / (TILE * scale)));
    const rows = Math.max(12, Math.floor(this.scale.height / (TILE * scale)));
    this.cameras.main.setZoom(scale).centerOn(cols * TILE / 2, rows * TILE / 2);
    this.cameras.main.roundPixels = true;
    if (this.office?.layout.cols === cols && this.office.layout.rows === rows) return;
    const office = generateOfficeLayout(cols, rows, 0, this.catalog);
    if (!office) return;
    this.office = office;
    this.world.forEach(object => object.destroy());
    this.world = [];
    this.blocked = getBlockedTiles(office.layout, this.catalog);
    this.seats().forEach(seat => this.blocked.delete(tileKey(seat.position.x, seat.position.y)));
    this.drawOffice();
    this.social?.clear();
    const seats = new SeatAssignmentSystem(this.seats());
    if (this.config) this.config.seatAssignment = seats;
    this.agentTiles.clear();
    this.reservedTiles.clear();
    for (const [id, character] of this.characters) {
      this.tweens.killTweensOf(character.sprite);
      this.tokens.set(id, (this.tokens.get(id) ?? 0) + 1);
      const seat = seats.assignSeat(id);
      const position = this.spawnPoint(id, seat?.position ?? { x: 1, y: rows - 1 });
      character.sprite.setVisible(!!position);
      if (!position) continue;
      character.setPosition((position.x + .5) * TILE, (position.y + 1) * TILE);
      character.sprite.setAlpha(1);
      character.setDirection(seat?.facing ?? 'south');
      const status = this.agents.get(id)?.status;
      character.setStatus(seat && (status === 'typing' || status === 'sitting') ? status : 'idle');
      this.agentTiles.set(id, position);
    }
    if (!this.preview) {
      for (const agent of this.agents.values()) {
        if (!this.characters.has(agent.id)) this.controller?.upsertAgent(agent);
      }
    }
  }

  private drawOffice() {
    const layout = this.office!.layout;
    const wall = (x: number, y: number) => x >= 0 && y >= 0 && x < layout.cols && y < layout.rows && getTile(layout, x, y) === TileType.WALL;
    for (let row = 0; row < layout.rows; row++) for (let col = 0; col < layout.cols; col++) {
      const tile = getTile(layout, col, row);
      if (tile === TileType.VOID) continue;
      const color = layout.tileColors?.[row * layout.cols + col];
      if (tile === TileType.WALL) {
        const mask = (wall(col, row - 1) ? 1 : 0) | (wall(col + 1, row) ? 2 : 0) | (wall(col, row + 1) ? 4 : 0) | (wall(col - 1, row) ? 8 : 0);
        this.world.push(this.add.image(col * TILE, (row + 1) * TILE - WALL_PIECE_HEIGHT, ensureWallTexture(this, mask, color)).setOrigin(0).setDepth((row + 1) * TILE));
      } else {
        this.world.push(this.add.image(col * TILE, row * TILE, ensureFloorTexture(this, tile, color)).setOrigin(0).setDepth(-1));
      }
    }
    for (const instance of layoutToDrawInstances(layout, this.catalog)) {
      this.world.push(this.add.image(instance.x, instance.y, furnitureTextureKey(instance.type)).setOrigin(0).setFlipX(instance.mirrored).setDepth(instance.zY));
    }
  }

  private clearCharacters() {
    for (const [id, character] of this.characters) {
      this.tokens.set(id, (this.tokens.get(id) ?? 0) + 1);
      this.tweens.killTweensOf(character.sprite);
      character.destroy();
    }
    this.characters.clear();
    this.agentTiles.clear();
    this.reservedTiles.clear();
  }

  update() {
    this.characters.forEach(character => character.setDepth(character.sprite.y + .5));
    this.social?.update();
  }
}
