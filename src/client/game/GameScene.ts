import Phaser from 'phaser';
import { sfx } from './SoundEffects';

const TILE_SIZE = 8;
const MAP_SIZE = 50;
const CANVAS_SIZE = 400; // 50 * 8 = 400

const TILE_AIR = 0;
const TILE_DIRT = 1;
const TILE_STONE = 2;
const TILE_RUBY_ORE = 3;
const TILE_GOLDEN_RUBY_ORE = 4;
const TILE_RUBY = 5;
const TILE_GOLDEN_RUBY = 6;

interface RubyEntity {
  sprite: Phaser.GameObjects.Sprite;
  gridX: number;
  gridY: number;
  type: number;
  isAttracted: boolean;
  isCollected: boolean;
}

export default class GameScene extends Phaser.Scene {
  mapMatrix: number[][] = [];
  tileSprites: (Phaser.GameObjects.Sprite | null)[][] = [];
  crackSprites: (Phaser.GameObjects.Sprite | null)[][] = [];
  player!: Phaser.GameObjects.Container;
  playerSprite!: Phaser.GameObjects.Sprite;
  pickaxe!: Phaser.GameObjects.Sprite;
  dustEmitter!: Phaser.GameObjects.Particles.ParticleEmitter;
  idleTween!: Phaser.Tweens.Tween;
  rubies: RubyEntity[] = [];
  
  playerGridX = 25;
  playerGridY = 2;
  
  score = 0;
  lives = 3; // The prompt said "deduct 1 life... and respawn him". Let's give 3 lives.
  startTime = 0;
  timeLeft = 60;
  timerEvent!: Phaser.Time.TimerEvent;
  
  keys!: {
    A: Phaser.Input.Keyboard.Key;
    D: Phaser.Input.Keyboard.Key;
    SPACE: Phaser.Input.Keyboard.Key;
    UP: Phaser.Input.Keyboard.Key;
    DOWN: Phaser.Input.Keyboard.Key;
    LEFT: Phaser.Input.Keyboard.Key;
    RIGHT: Phaser.Input.Keyboard.Key;
  };
  
  miningTimer = 0;
  miningTarget = { x: -1, y: -1 };
  miningStage = 0;
  
  fallStartY = -1;
  isAirborne = false;
  isDying = false;
  jumpCooldown = 0;
  moveCooldown = 0;
  domKeys: Record<string, boolean> = {};
  
  gravityTimer = 0;
  playerGravityTimer = 0;
  
  private boundKeyDown = (e: KeyboardEvent) => this.handleKeyDown(e);
  private boundKeyUp = (e: KeyboardEvent) => this.handleKeyUp(e);
  
  constructor() {
    super('GameScene');
  }

  preload() {
    // Load physical assets
    this.load.image('player', 'assets/player.png');
    this.load.image('dirt', 'assets/dirt.png');
    this.load.image('stone', 'assets/stone.png');
    this.load.image('ruby_ore', 'assets/ruby_ore.png');
    this.load.image('golden_ruby_ore', 'assets/golden_ruby_ore.png');
    this.load.image('ruby', 'assets/ruby.png');
    this.load.image('golden_ruby', 'assets/golden_ruby.png');

    // Generate programmatic textures for Cracking Overlay Stages (1 to 4)
    // @ts-expect-error - Phaser make.graphics options object typing is incomplete in current version
    const graphics = this.make.graphics({ x: 0, y: 0, add: false });
    for (let i = 1; i <= 4; i++) {
      graphics.fillStyle(0xFFFFFF, i * 0.2);
      graphics.fillRect(0, 0, TILE_SIZE, TILE_SIZE);
      graphics.generateTexture(`crack_${i}`, TILE_SIZE, TILE_SIZE);
      graphics.clear();
    }
    
    // Pickaxe texture
    graphics.fillStyle(0x8B4513); // Brown handle
    graphics.fillRect(2, 4, 4, 1);
    graphics.fillStyle(0x808080); // Grey head
    graphics.fillRect(4, 2, 2, 5);
    graphics.generateTexture('pickaxe', 8, 8);
    graphics.clear();

  }

  create() {
    this.score = 0;
    this.lives = 3;
    this.startTime = this.time.now;
    this.timeLeft = 60;
    this.rubies = [];

    this.timerEvent = this.time.addEvent({
      delay: 1000,
      callback: this.tickTimer,
      callbackScope: this,
      loop: true
    });

    this.generateMap();
    this.renderMap();
    
    this.playerSprite = this.add.sprite(0, 0, 'player');
    this.pickaxe = this.add.sprite(0, 0, 'pickaxe');
    this.pickaxe.setOrigin(0.2, 0.5);
    this.pickaxe.setVisible(false);
    
    this.player = this.add.container(
      this.playerGridX * TILE_SIZE + TILE_SIZE / 2, 
      this.playerGridY * TILE_SIZE + TILE_SIZE / 2, 
      [this.playerSprite, this.pickaxe]
    );

    this.idleTween = this.tweens.add({
      targets: this.playerSprite,
      scaleY: 0.9,
      y: 0.5,
      duration: 600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });

    this.dustEmitter = this.add.particles(0, 0, 'player', {
      tint: 0xcccccc,
      scale: { start: 0.3, end: 0 },
      alpha: { start: 0.6, end: 0 },
      speed: { min: 5, max: 20 },
      lifespan: 300,
      quantity: 1,
      emitting: false
    });
    
    // Set up Keyboard
    if (this.input.keyboard) {
      this.keys = {
        A: this.input.keyboard.addKey('A'),
        D: this.input.keyboard.addKey('D'),
        SPACE: this.input.keyboard.addKey('SPACE'),
        UP: this.input.keyboard.addKey('UP'),
        DOWN: this.input.keyboard.addKey('DOWN'),
        LEFT: this.input.keyboard.addKey('LEFT'),
        RIGHT: this.input.keyboard.addKey('RIGHT'),
      };
    }
    
    // For synthetic events from DOM:
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    
    // Camera logic: zoom in to show exactly 7x7 tiles (56x56 pixels visible area) scaled up to 400x400 canvas
    this.cameras.main.setBounds(0, 0, CANVAS_SIZE, CANVAS_SIZE);
    this.cameras.main.setZoom(CANVAS_SIZE / (7 * TILE_SIZE));
    this.cameras.main.startFollow(this.player, true, 0.1, 0.1);
  }
  
  handleKeyDown(event: KeyboardEvent) {
    this.domKeys[event.key] = true;
    if (event.key.toLowerCase() === 'a') this.domKeys['a'] = true;
    if (event.key.toLowerCase() === 'd') this.domKeys['d'] = true;
  }
  handleKeyUp(event: KeyboardEvent) {
    this.domKeys[event.key] = false;
    if (event.key.toLowerCase() === 'a') this.domKeys['a'] = false;
    if (event.key.toLowerCase() === 'd') this.domKeys['d'] = false;
    
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.key)) {
      this.resetMining();
    }
  }

  generateMap() {
    this.mapMatrix = [];
    for (let y = 0; y < MAP_SIZE; y++) {
      const row: number[] = [];
      for (let x = 0; x < MAP_SIZE; x++) {
        if (y < 3) {
          row.push(TILE_AIR);
        } else {
          const rand = Math.random();
          if (rand < 0.7) {
            row.push(TILE_DIRT);
          } else if (rand < 0.9) {
            row.push(TILE_STONE);
          } else {
            // Ruby (90% normal, 10% golden)
            if (Math.random() < 0.1) {
              row.push(TILE_GOLDEN_RUBY_ORE);
            } else {
              row.push(TILE_RUBY_ORE);
            }
          }
        }
      }
      this.mapMatrix.push(row);
    }
  }

  addBobbingAnimation(sprite: Phaser.GameObjects.Sprite) {
    this.tweens.add({
      targets: sprite,
      y: sprite.y - 2,
      duration: 500 + Math.random() * 200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }

  spawnRuby(x: number, y: number, gemType: number, playPop = true) {
    const px = x * TILE_SIZE + TILE_SIZE / 2;
    const py = y * TILE_SIZE + TILE_SIZE / 2;
    const sprite = this.add.sprite(px, py, gemType === TILE_RUBY ? 'ruby' : 'golden_ruby');
    
    const ruby: RubyEntity = {
      sprite,
      gridX: x,
      gridY: y,
      type: gemType,
      isAttracted: false,
      isCollected: false
    };
    this.rubies.push(ruby);

    if (playPop) {
      // Little pop animation for the drop, followed by bobbing idle
      this.tweens.add({
        targets: sprite,
        y: py - 4,
        yoyo: true,
        duration: 150,
        onComplete: () => {
          this.addBobbingAnimation(sprite);
        }
      });
    } else {
      this.addBobbingAnimation(sprite);
    }
  }

  updateRubies(delta: number) {
    const attractionRadius = 2.5 * TILE_SIZE; // 20 pixels
    const collectionRadius = 3; // 3 pixels

    for (let i = this.rubies.length - 1; i >= 0; i--) {
      const ruby = this.rubies[i];
      if (ruby.isCollected) continue;

      const px = this.player.x;
      const py = this.player.y;
      const rx = ruby.sprite.x;
      const ry = ruby.sprite.y;

      const dist = Phaser.Math.Distance.Between(rx, ry, px, py);

      if (dist <= attractionRadius) {
        ruby.isAttracted = true;
      }

      if (ruby.isAttracted) {
        // Stop any bobbing tween on the ruby sprite so it doesn't fight the movement
        this.tweens.killTweensOf(ruby.sprite);

        // Move towards player
        const angle = Phaser.Math.Angle.Between(rx, ry, px, py);
        const speed = 0.05 * delta;
        const moveDist = Math.max(speed, dist * 0.15);

        ruby.sprite.x += Math.cos(angle) * moveDist;
        ruby.sprite.y += Math.sin(angle) * moveDist;

        // Update grid position of the ruby based on its new coordinates
        ruby.gridX = Math.floor(ruby.sprite.x / TILE_SIZE);
        ruby.gridY = Math.floor(ruby.sprite.y / TILE_SIZE);

        // Check if close enough to collect
        const newDist = Phaser.Math.Distance.Between(ruby.sprite.x, ruby.sprite.y, px, py);
        if (newDist <= collectionRadius) {
          this.collectRubyEntity(ruby, i);
        } else {
          // Rotate the ruby and scale it down slightly as it comes closer
          ruby.sprite.angle += 0.5 * delta;
          const scaleVal = Math.max(0.4, Math.min(1.0, newDist / attractionRadius));
          ruby.sprite.setScale(scaleVal);
        }
      }
    }
  }

  collectRubyEntity(ruby: RubyEntity, index: number) {
    ruby.isCollected = true;
    
    if (ruby.type === TILE_RUBY) {
      this.addScore(10);
      this.addTime(1);
    } else if (ruby.type === TILE_GOLDEN_RUBY) {
      this.addScore(50);
      this.addTime(3);
    }
    sfx.playCollect();

    // Play a neat collection burst animation!
    this.tweens.killTweensOf(ruby.sprite);
    this.tweens.add({
      targets: ruby.sprite,
      scale: 1.5,
      alpha: 0,
      duration: 150,
      onComplete: () => {
        ruby.sprite.destroy();
      }
    });

    // Remove from the rubies array
    this.rubies.splice(index, 1);
  }

  renderMap() {
    this.tileSprites = [];
    this.crackSprites = [];
    for (let y = 0; y < MAP_SIZE; y++) {
      const spriteRow: (Phaser.GameObjects.Sprite | null)[] = [];
      const crackRow: (Phaser.GameObjects.Sprite | null)[] = [];
      for (let x = 0; x < MAP_SIZE; x++) {
        const tile = this.mapMatrix[y][x];
        const px = x * TILE_SIZE + TILE_SIZE / 2;
        const py = y * TILE_SIZE + TILE_SIZE / 2;
        
        let sprite: Phaser.GameObjects.Sprite | null = null;
        if (tile !== TILE_AIR) {
          if (tile === TILE_RUBY || tile === TILE_GOLDEN_RUBY) {
            this.mapMatrix[y][x] = TILE_AIR;
            this.spawnRuby(x, y, tile, false);
          } else {
            let texture = 'dirt';
            if (tile === TILE_STONE) texture = 'stone';
            else if (tile === TILE_RUBY_ORE) texture = 'ruby_ore';
            else if (tile === TILE_GOLDEN_RUBY_ORE) texture = 'golden_ruby_ore';
            
            sprite = this.add.sprite(px, py, texture);
          }
        }
        spriteRow.push(sprite);
        crackRow.push(null);
      }
      this.tileSprites.push(spriteRow);
      this.crackSprites.push(crackRow);
    }
  }

  override update(_time: number, delta: number) {
    if (this.isDying) return; // Freeze the world while the death animation plays
    if (this.jumpCooldown > 0) {
      this.jumpCooldown -= delta;
    }
    if (this.moveCooldown > 0) {
      this.moveCooldown -= delta;
    }
    this.handleMovement(delta);
    this.handleGravity(delta);
    this.updateRubies(delta);
  }

  addTime(seconds: number) {
    this.timeLeft = Math.min(99, this.timeLeft + seconds); // Cap at 99 seconds for clean UI layout
    window.dispatchEvent(new CustomEvent('rockey-event', { detail: { type: 'TIME_UPDATE', timeLeft: this.timeLeft } }));
  }

  emitDust() {
    this.dustEmitter.emitParticleAt(this.player.x, this.player.y + TILE_SIZE / 2, 2);
  }

  handleMovement(delta: number) {
    if (this.isAirborne) return;

    const A = this.keys.A.isDown || this.checkDomKey('a') || this.checkDomKey('ArrowLeft');
    const D = this.keys.D.isDown || this.checkDomKey('d') || this.checkDomKey('ArrowRight');
    const UP = this.keys.UP.isDown || this.checkDomKey('ArrowUp') || this.checkDomKey('w');
    const DOWN = this.keys.DOWN.isDown || this.checkDomKey('ArrowDown') || this.checkDomKey('s');
    const SPACE = this.keys.SPACE.isDown || this.checkDomKey(' ');

    let miningActive = false;
    let targetX = this.playerGridX;
    let targetY = this.playerGridY;

    // Movement or mining direction
    if (A && !D && this.moveCooldown <= 0) {
      this.playerSprite.scaleX = 1; // Face left
      if (this.canMove(this.playerGridX - 1, this.playerGridY)) {
        this.playerGridX--;
        this.updatePlayerSprite();
        this.moveCooldown = 150;
        this.keys.A.isDown = false;
        if (!this.isAirborne) this.emitDust();
      } else {
        targetX = this.playerGridX - 1;
        miningActive = true;
      }
    } else if (D && !A && this.moveCooldown <= 0) {
      this.playerSprite.scaleX = -1; // Face right
      if (this.canMove(this.playerGridX + 1, this.playerGridY)) {
        this.playerGridX++;
        this.updatePlayerSprite();
        this.moveCooldown = 150;
        this.keys.D.isDown = false;
        if (!this.isAirborne) this.emitDust();
      } else {
        targetX = this.playerGridX + 1;
        miningActive = true;
      }
    } else if (UP && this.moveCooldown <= 0) {
      targetY = this.playerGridY - 1;
      miningActive = true;
    } else if (DOWN && this.moveCooldown <= 0) {
      targetY = this.playerGridY + 1;
      miningActive = true;
    }

    // Touch mining check (if no active keyboard mining)
    if (!miningActive) {
      const pointer = this.input.activePointer;
      if (pointer.isDown) {
        const gridX = Math.floor(pointer.worldX / TILE_SIZE);
        const gridY = Math.floor(pointer.worldY / TILE_SIZE);
        const dx = gridX - this.playerGridX;
        const dy = gridY - this.playerGridY;
        
        if (Math.abs(dx) + Math.abs(dy) === 1) {
          targetX = gridX;
          targetY = gridY;
          miningActive = true;
        }
      }
    }

    if (miningActive) {
      if (targetX >= 0 && targetX < MAP_SIZE && targetY >= 0 && targetY < MAP_SIZE) {
        const targetTile = this.mapMatrix[targetY][targetX];
        if (targetTile !== TILE_AIR && targetTile !== TILE_STONE) {
          if (this.miningTarget.x !== targetX || this.miningTarget.y !== targetY) {
            this.resetMining();
            this.miningTarget = { x: targetX, y: targetY };
          }
          
          // Mining bump animation
          if (!this.tweens.isTweening(this.player)) {
            // Face the block being mined
            if (targetX < this.playerGridX) this.playerSprite.scaleX = 1;
            else if (targetX > this.playerGridX) this.playerSprite.scaleX = -1;

            this.tweens.add({
              targets: this.player,
              x: this.player.x + (targetX - this.playerGridX) * 2.5,
              y: this.player.y + (targetY - this.playerGridY) * 2.5,
              duration: 40,
              yoyo: true
            });

            // Pickaxe swing
            this.pickaxe.setVisible(true);
            this.tweens.killTweensOf(this.pickaxe);

            let startAngle = 0;
            let endAngle = 90;
            let px = 0;
            let py = 0;
            let pScaleX = 1;

            if (targetX > this.playerGridX) { px = 4; py = 0; startAngle = -45; endAngle = 45; pScaleX = 1; }
            else if (targetX < this.playerGridX) { px = -4; py = 0; startAngle = 45; endAngle = -45; pScaleX = -1; }
            else if (targetY < this.playerGridY) { px = 0; py = -4; startAngle = -135; endAngle = -45; pScaleX = 1; }
            else if (targetY > this.playerGridY) { px = 0; py = 4; startAngle = 45; endAngle = 135; pScaleX = 1; }

            this.pickaxe.setPosition(px, py);
            this.pickaxe.setScale(pScaleX, 1);
            this.pickaxe.setAngle(startAngle);
            
            this.tweens.add({
              targets: this.pickaxe,
              angle: endAngle,
              duration: 80,
              yoyo: true,
              onComplete: () => this.pickaxe.setVisible(false)
            });
          }
          
          this.miningTimer += delta;
          
          const newStage = Math.min(4, Math.floor(this.miningTimer / (250 / 4))) + 1;
          if (newStage > this.miningStage && newStage <= 4) {
            this.miningStage = newStage;
            this.updateCrackSprite(targetX, targetY, this.miningStage);
          }

          if (this.miningTimer >= 250) {
            this.breakBlock(targetX, targetY);
            this.resetMining();
          }
        } else {
          this.resetMining();
        }
      } else {
        this.resetMining();
      }
    } else {
      this.resetMining();
    }

    // Jump
    if (SPACE && this.jumpCooldown <= 0) {
      const onGround = this.playerGridY === MAP_SIZE - 1 || 
                       this.mapMatrix[this.playerGridY + 1][this.playerGridX] !== TILE_AIR;
      if (onGround && this.canMove(this.playerGridX, this.playerGridY - 1)) {
        this.playerGridY--;
        this.jumpCooldown = 300; // Suspend gravity for 300ms to allow arc
        this.updatePlayerSprite(true);
        sfx.playJump();
        this.keys.SPACE.isDown = false;
        this.domKeys[' '] = false; // Debounce touch input
        this.emitDust();
      }
    }
  }

  resetMining() {
    if (this.miningTarget.x !== -1) {
      if (this.crackSprites[this.miningTarget.y][this.miningTarget.x]) {
        this.crackSprites[this.miningTarget.y][this.miningTarget.x]!.destroy();
        this.crackSprites[this.miningTarget.y][this.miningTarget.x] = null;
      }
    }
    this.miningTimer = 0;
    this.miningStage = 0;
    this.miningTarget = { x: -1, y: -1 };
    this.pickaxe.setVisible(false);
  }

  canMove(tx: number, ty: number) {
    if (tx < 0 || tx >= MAP_SIZE || ty < 0 || ty >= MAP_SIZE) return false;
    const tile = this.mapMatrix[ty][tx];
    
    if (tile === TILE_RUBY || tile === TILE_GOLDEN_RUBY) {
      this.collectGem(tx, ty);
      return true; // allow walking into gems to collect them
    }
    
    return tile === TILE_AIR;
  }

  updatePlayerSprite(isJump = false, instant = false, isFall = false) {
    const targetX = this.playerGridX * TILE_SIZE + TILE_SIZE / 2;
    const targetY = this.playerGridY * TILE_SIZE + TILE_SIZE / 2;
    
    if (instant) {
      this.player.x = targetX;
      this.player.y = targetY;
      return;
    }
    
    if (isJump) {
      this.tweens.add({ targets: this.player, y: targetY, duration: 150, ease: 'Sine.easeOut' });
      this.tweens.add({ targets: this.player, scaleY: 1.4, scaleX: 0.6, duration: 75, yoyo: true });
    } else if (isFall) {
      this.tweens.add({ targets: this.player, y: targetY, duration: 80, ease: 'Sine.easeIn' });
      this.tweens.add({ targets: this.player, scaleY: 1.1, scaleX: 0.9, duration: 40, yoyo: true });
    } else {
      const dir = targetX > this.player.x ? 1 : targetX < this.player.x ? -1 : 0;
      this.tweens.add({ targets: this.player, x: targetX, y: targetY, duration: 80, ease: 'Linear' });
      if (dir !== 0) {
        this.tweens.add({ targets: this.player, angle: dir * 15, duration: 40, yoyo: true });
      }
    }
  }

  updateCrackSprite(x: number, y: number, stage: number) {
    if (this.crackSprites[y][x]) {
      this.crackSprites[y][x]!.destroy();
    }
    const px = x * TILE_SIZE + TILE_SIZE / 2;
    const py = y * TILE_SIZE + TILE_SIZE / 2;
    this.crackSprites[y][x] = this.add.sprite(px, py, `crack_${stage}`);
  }

  breakBlock(x: number, y: number) {
    const tile = this.mapMatrix[y][x];
    
    // Check if mining a dropped gem directly
    const targetRuby = this.rubies.find(r => r.gridX === x && r.gridY === y && !r.isCollected);
    if (targetRuby) {
      this.collectRubyEntity(targetRuby, this.rubies.indexOf(targetRuby));
      return;
    }
    
    // Set 0.3 second movement cooldown after mining a block
    this.moveCooldown = 300;
    
    let isOre = false;
    let gemType = TILE_AIR;
    
    if (tile === TILE_RUBY_ORE) {
      isOre = true;
      gemType = TILE_RUBY;
    } else if (tile === TILE_GOLDEN_RUBY_ORE) {
      isOre = true;
      gemType = TILE_GOLDEN_RUBY;
    }

    sfx.playMine();

    // Particle FX
    const px = x * TILE_SIZE + TILE_SIZE / 2;
    const py = y * TILE_SIZE + TILE_SIZE / 2;
    
    if (tile === TILE_DIRT || tile === TILE_STONE) {
      const color = tile === TILE_DIRT ? 0x8B4513 : 0x808080;
      const emitter = this.add.particles(px, py, 'player', {
        tint: color,
        scale: { start: 0.5, end: 0 },
        speed: { min: 20, max: 50 },
        lifespan: 200,
        quantity: 5,
        gravityY: 100,
        emitting: false
      });
      emitter.explode();
    } else if (isOre) {
      const emitter = this.add.particles(px, py, 'player', {
        tint: [0xFF0044, 0xFFC107],
        scale: { start: 0.6, end: 0 },
        speed: { min: 40, max: 100 },
        lifespan: 400,
        quantity: 10,
        gravityY: 200,
        emitting: false
      });
      emitter.explode();
    }

    if (this.tileSprites[y][x]) {
      const spriteToDestroy = this.tileSprites[y][x]!;
      this.tweens.add({
        targets: spriteToDestroy,
        scale: 0,
        alpha: 0,
        angle: 45,
        duration: 150,
        onComplete: () => spriteToDestroy.destroy()
      });
      this.tileSprites[y][x] = null;
    }

    if (isOre) {
      this.mapMatrix[y][x] = TILE_AIR;
      this.spawnRuby(x, y, gemType);
    } else {
      this.mapMatrix[y][x] = TILE_AIR;
    }
  }

  collectGem(x: number, y: number) {
    const tile = this.mapMatrix[y][x];
    if (tile === TILE_RUBY) {
      this.addScore(10);
      this.addTime(1);
    } else if (tile === TILE_GOLDEN_RUBY) {
      this.addScore(50);
      this.addTime(3);
    }
    sfx.playCollect();
    
    this.mapMatrix[y][x] = TILE_AIR;
    const gemSprite = this.tileSprites[y][x];
    if (gemSprite) {
      this.tweens.killTweensOf(gemSprite); // Stop the floating/bobbing!
      this.tweens.add({
        targets: gemSprite,
        y: gemSprite.y - 15,
        alpha: 0,
        scale: 1.5,
        duration: 300,
        ease: 'Power2',
        onComplete: () => gemSprite.destroy()
      });
      this.tileSprites[y][x] = null;
    }
  }

  addScore(pts: number) {
    this.score += pts;
    window.dispatchEvent(new CustomEvent('rockey-event', { detail: { type: 'SCORE_UPDATE', score: this.score } }));
  }

  handleGravity(delta: number) {
    this.gravityTimer -= delta;
    if (this.gravityTimer <= 0) {
      this.gravityTimer = 80;

      // Stone Gravity Engine (Bottom-to-Top)
      for (let y = MAP_SIZE - 2; y >= 0; y--) {
        for (let x = 0; x < MAP_SIZE; x++) {
          if (this.mapMatrix[y][x] === TILE_STONE) {
            if (this.mapMatrix[y + 1][x] === TILE_AIR) {
              // Move item down
              const fallingTile = this.mapMatrix[y][x];
              this.mapMatrix[y + 1][x] = fallingTile;
              this.mapMatrix[y][x] = TILE_AIR;
              
              if (this.tileSprites[y][x]) {
                const sprite = this.tileSprites[y][x]!;
                this.tileSprites[y + 1][x] = sprite;
                this.tileSprites[y][x] = null;
                
                this.tweens.add({
                  targets: sprite,
                  y: (y + 1) * TILE_SIZE + TILE_SIZE / 2,
                  duration: 80,
                  ease: 'Linear'
                });
              }

              // Displace any ruby at y+1 up to y
              const targetRubies = this.rubies.filter(
                r => r.gridX === x && r.gridY === y + 1 && !r.isCollected && !r.isAttracted
              );
              targetRubies.forEach(targetRuby => {
                targetRuby.gridY = y;
                this.tweens.killTweensOf(targetRuby.sprite);
                this.tweens.add({
                  targets: targetRuby.sprite,
                  y: y * TILE_SIZE + TILE_SIZE / 2,
                  duration: 80,
                  ease: 'Linear'
                });
              });

              // Crush check only applies to stone! We don't get crushed by dropping rubies
              if (fallingTile === TILE_STONE && this.playerGridX === x && this.playerGridY === y + 1) {
                this.triggerDeath('crush');
              }
            }
          }
        }
      }

      // Ruby Gravity (Bottom-to-Top)
      const sortedRubies = [...this.rubies].sort((a, b) => b.gridY - a.gridY);
      for (const ruby of sortedRubies) {
        if (ruby.isCollected || ruby.isAttracted) continue;
        const rx = ruby.gridX;
        const ry = ruby.gridY;
        if (ry < MAP_SIZE - 1) {
          if (this.mapMatrix[ry + 1][rx] === TILE_AIR) {
            const rubyBelow = this.rubies.some(
              r => r.gridX === rx && r.gridY === ry + 1 && !r.isCollected && !r.isAttracted
            );
            if (!rubyBelow) {
              ruby.gridY++;
              this.tweens.add({
                targets: ruby.sprite,
                y: ruby.gridY * TILE_SIZE + TILE_SIZE / 2,
                duration: 80,
                ease: 'Linear'
              });
            }
          }
        }
      }
    }

    // Player Gravity (Fall Damage Tracker)
    this.playerGravityTimer -= delta;
    if (this.playerGravityTimer <= 0) {
      let isFalling = false;
      
      if (this.playerGridY < MAP_SIZE - 1) {
        const tileBelow = this.mapMatrix[this.playerGridY + 1][this.playerGridX];
        const isAirBelow = tileBelow === TILE_AIR;

        if (this.jumpCooldown <= 0 && isAirBelow) {
          if (!this.isAirborne) {
            this.isAirborne = true;
            this.fallStartY = this.playerGridY;
          }
          this.playerGridY++;
          this.updatePlayerSprite(false, false, true);
          isFalling = true;
        } else if (this.jumpCooldown <= 0) {
          if (this.isAirborne) {
            const fallDistance = this.playerGridY - this.fallStartY;
            this.isAirborne = false;
            if (fallDistance >= 5) {
              this.triggerDeath('fall');
            }
          }
        }
      }
      
      this.playerGravityTimer = isFalling ? 80 : 0;
    }
  }

  tickTimer() {
    if (this.timeLeft > 0) {
      this.timeLeft--;
      window.dispatchEvent(new CustomEvent('rockey-event', { detail: { type: 'TIME_UPDATE', timeLeft: this.timeLeft } }));
      if (this.timeLeft <= 0) {
        this.triggerVictory();
      }
    }
  }

  triggerDeath(_reason: string) {
    if (this.isDying) return; // Already dying, ignore further hits
    this.isDying = true;

    this.cameras.main.shake(150, 0.01);
    this.lives--;
    sfx.playHurt();
    this.resetMining();
    this.isAirborne = false;
    window.dispatchEvent(new CustomEvent('rockey-event', { detail: { type: 'LIVES_UPDATE', lives: this.lives } }));

    this.playDeathAnimation(() => {
      if (this.lives <= 0) {
        if (this.timerEvent) {
          this.timerEvent.destroy();
        }
        const timeSeconds = Math.floor((this.time.now - this.startTime) / 1000);
        window.dispatchEvent(new CustomEvent('rockey-event', { detail: { type: 'GAMEOVER', score: this.score, timeSeconds } }));
        this.scene.pause();
      } else {
        // Respawn logic (find valid air near top)
        this.playerGridX = 25;
        this.playerGridY = 2;

        // Check if there is ground under the respawn position
        const targetX = this.playerGridX;
        const targetY = this.playerGridY + 1;
        if (targetY < MAP_SIZE) {
          const tileBelow = this.mapMatrix[targetY][targetX];
          const isGround = tileBelow === TILE_DIRT || tileBelow === TILE_STONE || 
                           tileBelow === TILE_RUBY_ORE || tileBelow === TILE_GOLDEN_RUBY_ORE;
          if (!isGround) {
            // Player is in the air. Find nearby ground like dirt, stone, or ores and change the tile into it.
            const newTile = this.findNearbyGround(targetX, targetY);
            this.changeTile(targetX, targetY, newTile);
          }
        }

        this.updatePlayerSprite(false, true);
        this.isDying = false;
      }
    });
  }

  // ~1.2s "taking damage" animation: flash the whole player red/white, blink, and
  // give a little squash-pop before respawning (instead of an instant respawn).
  playDeathAnimation(onComplete: () => void) {
    const DURATION = 1200;
    const FLASH_INTERVAL = 120;

    let red = true;
    (this.playerSprite as unknown as { setTintFill: (color: number) => void }).setTintFill(0xff0000);
    const flashEvent = this.time.addEvent({
      delay: FLASH_INTERVAL,
      loop: true,
      callback: () => {
        red = !red;
        (this.playerSprite as unknown as { setTintFill: (color: number) => void }).setTintFill(red ? 0xff0000 : 0xffffff);
      }
    });

    // Squash-pop reaction
    this.tweens.add({
      targets: this.player,
      scaleX: 1.3,
      scaleY: 0.7,
      duration: 150,
      yoyo: true,
      ease: 'Sine.easeOut'
    });

    // Blink the player on/off while it flashes
    const blinkTween = this.tweens.add({
      targets: this.player,
      alpha: 0.25,
      duration: FLASH_INTERVAL,
      yoyo: true,
      repeat: -1
    });

    this.time.delayedCall(DURATION, () => {
      flashEvent.destroy();
      blinkTween.stop();
      this.playerSprite.clearTint();
      this.player.setAlpha(1);
      this.player.setScale(1);
      onComplete();
    });
  }

  triggerVictory() {
    if (this.timerEvent) {
      this.timerEvent.destroy();
    }
    sfx.playVictory();
    const timeSeconds = Math.floor((this.time.now - this.startTime) / 1000);
    window.dispatchEvent(new CustomEvent('rockey-event', { detail: { type: 'VICTORY', score: this.score, timeSeconds } }));
    this.scene.pause();
  }
  
  findNearbyGround(startX: number, startY: number): number {
    // Search in expanding rings of Manhattan/Chebyshev distance
    for (let r = 1; r < MAP_SIZE; r++) {
      for (let dy = -r; dy <= r; dy++) {
        for (let dx = -r; dx <= r; dx++) {
          // Check only the boundary of the square ring of radius r
          if (Math.abs(dx) !== r && Math.abs(dy) !== r) {
            continue;
          }
          const tx = startX + dx;
          const ty = startY + dy;
          if (tx >= 0 && tx < MAP_SIZE && ty >= 0 && ty < MAP_SIZE) {
            const tile = this.mapMatrix[ty][tx];
            if (
              tile === TILE_DIRT ||
              tile === TILE_STONE ||
              tile === TILE_RUBY_ORE ||
              tile === TILE_GOLDEN_RUBY_ORE
            ) {
              return tile;
            }
          }
        }
      }
    }
    // Fallback if absolutely no ground is found in the entire map
    return TILE_DIRT;
  }

  changeTile(x: number, y: number, tileType: number) {
    if (x < 0 || x >= MAP_SIZE || y < 0 || y >= MAP_SIZE) return;

    if (this.tileSprites[y][x]) {
      this.tileSprites[y][x]!.destroy();
      this.tileSprites[y][x] = null;
    }
    if (this.crackSprites[y][x]) {
      this.crackSprites[y][x]!.destroy();
      this.crackSprites[y][x] = null;
    }

    if (tileType === TILE_RUBY || tileType === TILE_GOLDEN_RUBY) {
      this.mapMatrix[y][x] = TILE_AIR;
      this.spawnRuby(x, y, tileType);
      return;
    }

    this.mapMatrix[y][x] = tileType;

    if (tileType !== TILE_AIR) {
      let texture = 'dirt';
      if (tileType === TILE_STONE) texture = 'stone';
      else if (tileType === TILE_RUBY_ORE) texture = 'ruby_ore';
      else if (tileType === TILE_GOLDEN_RUBY_ORE) texture = 'golden_ruby_ore';

      const px = x * TILE_SIZE + TILE_SIZE / 2;
      const py = y * TILE_SIZE + TILE_SIZE / 2;
      const sprite = this.add.sprite(px, py, texture);
      this.tileSprites[y][x] = sprite;
    }
  }

  checkDomKey(key: string) {
    return !!this.domKeys[key] || !!this.domKeys[key.toLowerCase()];
  }
}
