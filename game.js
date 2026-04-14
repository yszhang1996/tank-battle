// 游戏常量
const CELL_SIZE = 40;
const MAP_SIZE = 13;
const CANVAS_SIZE = CELL_SIZE * MAP_SIZE;

// 地形类型
const TERRAIN = {
    EMPTY: 0,
    BRICK: 1,
    STEEL: 2,
    FOREST: 3,
    WATER: 4,
    BASE: 5
};

// 方向
const DIRECTION = {
    UP: 0,
    RIGHT: 1,
    DOWN: 2,
    LEFT: 3
};

// 敌方坦克类型
const ENEMY_TYPES = {
    LIGHT: { hp: 1, speed: 2, fireRate: 60, color: '#ff6b6b', score: 100 },
    ARMORED: { hp: 1, speed: 3, fireRate: 60, color: '#4ecdc4', score: 100 },
    HEAVY: { hp: 4, speed: 1, fireRate: 120, color: '#95e1d3', score: 100 },
    RAPID: { hp: 1, speed: 1.5, fireRate: 30, color: '#f38181', score: 100 }
};

// 道具类型
const POWERUP_TYPES = {
    STAR: { icon: '⭐', effect: 'power' },
    CLOCK: { icon: '⏱️', effect: 'freeze' },
    BOMB: { icon: '💣', effect: 'bomb' },
    SHIP: { icon: '🚢', effect: 'ship' },
    HELMET: { icon: '🛡️', effect: 'shield' },
    SHOVEL: { icon: '🛠️', effect: 'shovel' },
    TANK: { icon: '🎮', effect: 'life' }
};

// 地图数据
const LEVEL_MAP = [
    [0,0,0,0,0,0,0,0,0,0,0,0,0],
    [0,0,1,1,0,0,1,1,0,0,1,1,0],
    [0,0,1,1,0,0,1,1,0,0,1,1,0],
    [0,0,1,1,0,0,1,1,0,0,1,1,0],
    [0,0,0,0,0,0,0,0,0,0,0,0,0],
    [0,1,1,0,2,2,0,2,2,0,1,1,0],
    [0,1,1,0,2,2,0,2,2,0,1,1,0],
    [0,0,0,0,0,0,0,0,0,0,0,0,0],
    [1,1,0,0,1,1,1,1,1,0,0,1,1],
    [1,1,0,0,1,1,1,1,1,0,0,1,1],
    [0,0,0,0,0,0,0,0,0,0,0,0,0],
    [0,0,1,1,0,0,5,0,0,1,1,0,0],
    [0,0,1,1,0,0,5,0,0,1,1,0,0]
];

// 粒子效果类
class Particle {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.active = true;
        this.life = 30;
        this.maxLife = 30;
        this.size = type === 'big' ? 40 : 20;
    }

    update() {
        this.life--;
        if (this.life <= 0) {
            this.active = false;
        }
    }

    draw(ctx) {
        const alpha = this.life / this.maxLife;
        ctx.save();
        ctx.globalAlpha = alpha;
        
        const gradient = ctx.createRadialGradient(this.x, this.y, 0, this.x, this.y, this.size);
        gradient.addColorStop(0, '#ffff00');
        gradient.addColorStop(0.5, '#ff6600');
        gradient.addColorStop(1, 'transparent');
        
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size * (2 - alpha), 0, Math.PI * 2);
        ctx.fill();
        
        ctx.restore();
    }
}

// 子弹类
class Bullet {
    constructor(x, y, direction, isPlayer, power = 1) {
        this.x = x;
        this.y = y;
        this.direction = direction;
        this.isPlayer = isPlayer;
        this.power = power;
        this.speed = 8;
        this.width = 8;
        this.height = 8;
        this.active = true;
    }

    update() {
        switch(this.direction) {
            case DIRECTION.UP: this.y -= this.speed; break;
            case DIRECTION.DOWN: this.y += this.speed; break;
            case DIRECTION.LEFT: this.x -= this.speed; break;
            case DIRECTION.RIGHT: this.x += this.speed; break;
        }

        if (this.x < 0 || this.x > CANVAS_SIZE || 
            this.y < 0 || this.y > CANVAS_SIZE) {
            this.active = false;
        }
    }

    draw(ctx) {
        ctx.fillStyle = this.isPlayer ? '#ffff00' : '#ff0000';
        ctx.fillRect(this.x - 4, this.y - 4, 8, 8);
    }

    getRect() {
        return { x: this.x - 4, y: this.y - 4, width: 8, height: 8 };
    }
}

// 道具类
class PowerUp {
    constructor(x, y, type) {
        this.x = x;
        this.y = y;
        this.type = type;
        this.active = true;
        this.lifeTime = 600;
        this.blink = false;
    }

    update() {
        this.lifeTime--;
        this.blink = Math.floor(this.lifeTime / 10) % 2 === 0;
        if (this.lifeTime <= 0) {
            this.active = false;
        }
    }

    draw(ctx) {
        if (!this.blink) return;
        const config = POWERUP_TYPES[this.type];
        ctx.font = '24px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(config.icon, this.x + 20, this.y + 30);
    }

    getRect() {
        return { x: this.x, y: this.y, width: 40, height: 40 };
    }
}

// 坦克基类
class Tank {
    constructor(x, y, direction = DIRECTION.UP) {
        this.x = x;
        this.y = y;
        this.direction = direction;
        this.width = 36;
        this.height = 36;
        this.speed = 2;
        this.active = true;
        this.bullets = [];
        this.fireCooldown = 0;
        this.shieldTime = 0;
        this.blink = false;
    }

    getRect() {
        return { x: this.x, y: this.y, width: this.width, height: this.height };
    }

    canMove(newX, newY, game) {
        if (newX < 0 || newX > CANVAS_SIZE - this.width ||
            newY < 0 || newY > CANVAS_SIZE - this.height) {
            return false;
        }

        const corners = [
            { x: newX, y: newY },
            { x: newX + this.width - 1, y: newY },
            { x: newX, y: newY + this.height - 1 },
            { x: newX + this.width - 1, y: newY + this.height - 1 }
        ];

        for (let corner of corners) {
            const col = Math.floor(corner.x / CELL_SIZE);
            const row = Math.floor(corner.y / CELL_SIZE);
            
            if (row >= 0 && row < MAP_SIZE && col >= 0 && col < MAP_SIZE) {
                const terrain = game.map[row][col];
                if (terrain === TERRAIN.BRICK || 
                    terrain === TERRAIN.STEEL || 
                    terrain === TERRAIN.BASE) {
                    return false;
                }
                if (terrain === TERRAIN.WATER && !(this instanceof PlayerTank && this.hasShip)) {
                    return false;
                }
            }
        }

        const newRect = { x: newX, y: newY, width: this.width, height: this.height };
        
        if (!(this instanceof PlayerTank) && game.player.active) {
            if (this.checkRectCollision(newRect, game.player.getRect())) {
                return false;
            }
        }

        for (let enemy of game.enemies) {
            if (enemy !== this && enemy.active) {
                if (this.checkRectCollision(newRect, enemy.getRect())) {
                    return false;
                }
            }
        }

        return true;
    }

    checkRectCollision(rect1, rect2) {
        return rect1.x < rect2.x + rect2.width &&
               rect1.x + rect1.width > rect2.x &&
               rect1.y < rect2.y + rect2.height &&
               rect1.y + rect1.height > rect2.y;
    }

    move(direction, game) {
        this.direction = direction;
        let newX = this.x;
        let newY = this.y;

        switch(direction) {
            case DIRECTION.UP: newY -= this.speed; break;
            case DIRECTION.DOWN: newY += this.speed; break;
            case DIRECTION.LEFT: newX -= this.speed; break;
            case DIRECTION.RIGHT: newX += this.speed; break;
        }

        if (this.canMove(newX, newY, game)) {
            this.x = newX;
            this.y = newY;
            return true;
        }
        return false;
    }

    fire(power = 1) {
        if (this.fireCooldown > 0) return;
        
        let bulletX = this.x + this.width / 2;
        let bulletY = this.y + this.height / 2;
        
        const offset = 25;
        switch(this.direction) {
            case DIRECTION.UP: bulletY -= offset; break;
            case DIRECTION.DOWN: bulletY += offset; break;
            case DIRECTION.LEFT: bulletX -= offset; break;
            case DIRECTION.RIGHT: bulletX += offset; break;
        }

        this.bullets.push(new Bullet(bulletX, bulletY, this.direction, this instanceof PlayerTank, power));
        this.fireCooldown = this instanceof PlayerTank ? 30 : 60;
    }

    updateBullets() {
        for (let bullet of this.bullets) {
            bullet.update();
        }
        this.bullets = this.bullets.filter(b => b.active);
        if (this.fireCooldown > 0) this.fireCooldown--;
        if (this.shieldTime > 0) {
            this.shieldTime--;
            this.blink = Math.floor(this.shieldTime / 5) % 2 === 0;
        }
    }

    draw(ctx) {
        if (!this.active) return;
        
        if (this.shieldTime > 0 && this.blink) return;

        ctx.save();
        ctx.translate(this.x + this.width/2, this.y + this.height/2);
        ctx.rotate(this.direction * Math.PI / 2);
        ctx.translate(-this.width/2, -this.height/2);
        
        this.drawTank(ctx);
        
        ctx.restore();

        if (this.shieldTime > 0) {
            ctx.strokeStyle = '#00ffff';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(this.x + this.width/2, this.y + this.height/2, 22, 0, Math.PI * 2);
            ctx.stroke();
        }

        for (let bullet of this.bullets) {
            bullet.draw(ctx);
        }
    }

    drawTank(ctx) {
        // 子类实现
    }
}

// 玩家坦克类
class PlayerTank extends Tank {
    constructor(x, y) {
        super(x, y, DIRECTION.UP);
        this.power = 1;
        this.lives = 3;
        this.hasShip = false;
    }

    drawTank(ctx) {
        ctx.fillStyle = '#ffff00';
        ctx.fillRect(4, 4, 28, 28);
        
        ctx.fillStyle = '#cc9900';
        ctx.fillRect(0, 0, 8, 36);
        ctx.fillRect(28, 0, 8, 36);
        
        ctx.fillStyle = '#ffff00';
        ctx.fillRect(12, 12, 12, 12);
        
        ctx.fillStyle = '#ffff00';
        ctx.fillRect(14, 0, 8, 18);
        
        if (this.power >= 2) {
            ctx.fillStyle = '#ff6600';
            ctx.fillRect(10, 8, 16, 4);
        }
        if (this.power >= 3) {
            ctx.fillStyle = '#ff0000';
            ctx.fillRect(8, 4, 20, 4);
        }
    }

    respawn() {
        this.x = 4 * CELL_SIZE + 2;
        this.y = 12 * CELL_SIZE + 2;
        this.direction = DIRECTION.UP;
        this.power = 1;
        this.shieldTime = 180;
        this.bullets = [];
    }
}

// 敌方坦克类
class EnemyTank extends Tank {
    constructor(x, y, type) {
        super(x, y, DIRECTION.DOWN);
        this.type = type;
        this.config = ENEMY_TYPES[type];
        this.hp = this.config.hp;
        this.speed = this.config.speed;
        this.maxHp = this.config.hp;
        this.moveTimer = 0;
        this.moveDuration = 0;
        this.isRed = false;
        this.blinkTimer = 0;
    }

    drawTank(ctx) {
        if (this.isRed) {
            this.blinkTimer++;
            if (Math.floor(this.blinkTimer / 10) % 2 === 0) {
                ctx.fillStyle = '#ff0000';
            } else {
                ctx.fillStyle = this.config.color;
            }
        } else {
            ctx.fillStyle = this.config.color;
        }
        
        ctx.fillRect(4, 4, 28, 28);
        
        ctx.fillStyle = '#666';
        ctx.fillRect(0, 0, 8, 36);
        ctx.fillRect(28, 0, 8, 36);
        
        ctx.fillStyle = this.isRed && Math.floor(this.blinkTimer / 10) % 2 === 0 ? '#ff0000' : this.config.color;
        ctx.fillRect(12, 12, 12, 12);
        
        ctx.fillRect(14, 0, 8, 18);
        
        if (this.hp > 1) {
            ctx.fillStyle = '#ff0000';
            for (let i = 0; i < this.hp; i++) {
                ctx.fillRect(4 + i * 8, 34, 6, 2);
            }
        }
    }

    aiUpdate(game) {
        if (game.freezeTime > 0) return;

        this.moveTimer++;
        
        if (this.moveTimer >= this.moveDuration || !this.move(this.direction, game)) {
            this.moveTimer = 0;
            this.moveDuration = 30 + Math.random() * 60;
            
            const directions = [DIRECTION.UP, DIRECTION.RIGHT, DIRECTION.DOWN, DIRECTION.LEFT];
            
            if (game.player.active && Math.random() < 0.4) {
                const dx = game.player.x - this.x;
                const dy = game.player.y - this.y;
                
                if (Math.abs(dx) > Math.abs(dy)) {
                    this.direction = dx > 0 ? DIRECTION.RIGHT : DIRECTION.LEFT;
                } else {
                    this.direction = dy > 0 ? DIRECTION.DOWN : DIRECTION.UP;
                }
            } else {
                this.direction = directions[Math.floor(Math.random() * directions.length)];
            }
        }

        if (Math.random() < 0.02) {
            this.fire();
        }
        
        if (game.player.active && Math.random() < 0.1) {
            const dx = Math.abs(game.player.x - this.x);
            const dy = Math.abs(game.player.y - this.y);
            
            if ((dx < 20 && dy < 200) || (dy < 20 && dx < 200)) {
                if (dx < 20) {
                    this.direction = game.player.y > this.y ? DIRECTION.DOWN : DIRECTION.UP;
                } else {
                    this.direction = game.player.x > this.x ? DIRECTION.RIGHT : DIRECTION.LEFT;
                }
                this.fire();
            }
        }
    }
}

// 游戏主类
class Game {
    constructor() {
        this.canvas = document.getElementById('gameCanvas');
        this.ctx = this.canvas.getContext('2d');
        this.state = 'menu';
        this.map = [];
        this.player = null;
        this.enemies = [];
        this.powerUps = [];
        this.particles = [];
        this.score = 0;
        this.enemyCount = 20;
        this.maxEnemiesOnScreen = 4;
        this.enemySpawnTimer = 0;
        this.freezeTime = 0;
        this.shovelTime = 0;
        this.keys = {};
        this.loopRunning = false;
        
        this.initEvents();
        this.initMap();
    }

    initEvents() {
        window.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();
            const code = e.code;
            
            this.keys[key] = true;
            
            if (code === 'KeyW' || code === 'ArrowUp') this.keys['up'] = true;
            if (code === 'KeyS' || code === 'ArrowDown') this.keys['down'] = true;
            if (code === 'KeyA' || code === 'ArrowLeft') this.keys['left'] = true;
            if (code === 'KeyD' || code === 'ArrowRight') this.keys['right'] = true;
            
            if (this.state === 'playing') {
                if (key === 'j' || key === ' ' || code === 'KeyJ' || code === 'Space') {
                    e.preventDefault();
                    if (this.player && this.player.active) {
                        this.player.fire(this.player.power);
                    }
                }
                if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(key) ||
                    ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(code)) {
                    e.preventDefault();
                }
            }
        });
        
        window.addEventListener('keyup', (e) => {
            const key = e.key.toLowerCase();
            const code = e.code;
            
            this.keys[key] = false;
            
            if (code === 'KeyW' || code === 'ArrowUp') this.keys['up'] = false;
            if (code === 'KeyS' || code === 'ArrowDown') this.keys['down'] = false;
            if (code === 'KeyA' || code === 'ArrowLeft') this.keys['left'] = false;
            if (code === 'KeyD' || code === 'ArrowRight') this.keys['right'] = false;
        });
    }

    initMap() {
        this.map = LEVEL_MAP.map(row => [...row]);
    }

    start() {
        document.getElementById('startScreen').classList.add('hidden');
        document.getElementById('gameOverScreen').classList.add('hidden');
        document.getElementById('winScreen').classList.add('hidden');
        
        this.state = 'playing';
        this.score = 0;
        this.enemyCount = 20;
        this.initMap();
        
        this.player = new PlayerTank(4 * CELL_SIZE + 2, 12 * CELL_SIZE + 2);
        this.player.shieldTime = 180;
        
        this.enemies = [];
        this.powerUps = [];
        this.particles = [];
        this.freezeTime = 0;
        this.shovelTime = 0;
        this.keys = {};
        
        this.updateUI();
        
        if (!this.loopRunning) {
            this.loopRunning = true;
            this.gameLoop();
        }
    }

    restart() {
        this.start();
    }

    spawnEnemy() {
        if (this.enemies.length >= this.maxEnemiesOnScreen || this.enemyCount <= 0) return;
        
        const spawnPoints = [
            { x: 0, y: 0 },
            { x: 12 * CELL_SIZE, y: 0 },
            { x: 6 * CELL_SIZE, y: 0 }
        ];
        
        const spawn = spawnPoints[Math.floor(Math.random() * spawnPoints.length)];
        const spawnRect = { x: spawn.x, y: spawn.y, width: 36, height: 36 };
        
        for (let enemy of this.enemies) {
            if (this.checkRectCollision(spawnRect, enemy.getRect())) return;
        }
        if (this.checkRectCollision(spawnRect, this.player.getRect())) return;
        
        const types = Object.keys(ENEMY_TYPES);
        const type = types[Math.floor(Math.random() * types.length)];
        
        const enemy = new EnemyTank(spawn.x + 2, spawn.y + 2, type);
        
        if (Math.random() < 0.2) {
            enemy.isRed = true;
        }
        
        this.enemies.push(enemy);
    }

    checkRectCollision(rect1, rect2) {
        return rect1.x < rect2.x + rect2.width &&
               rect1.x + rect1.width > rect2.x &&
               rect1.y < rect2.y + rect2.height &&
               rect1.y + rect1.height > rect2.y;
    }

    handleInput() {
        if (!this.player || !this.player.active) return;
        
        let moved = false;
        
        if (this.keys['w'] || this.keys['arrowup'] || this.keys['up']) {
            moved = this.player.move(DIRECTION.UP, this);
        }
        if (this.keys['s'] || this.keys['arrowdown'] || this.keys['down']) {
            moved = this.player.move(DIRECTION.DOWN, this);
        }
        if (this.keys['a'] || this.keys['arrowleft'] || this.keys['left']) {
            moved = this.player.move(DIRECTION.LEFT, this);
        }
        if (this.keys['d'] || this.keys['arrowright'] || this.keys['right']) {
            moved = this.player.move(DIRECTION.RIGHT, this);
        }
    }

    update() {
        if (this.state !== 'playing') return;

        this.handleInput();

        if (this.player.active) {
            this.player.updateBullets();
        }

        this.enemySpawnTimer++;
        if (this.enemySpawnTimer >= 120) {
            this.spawnEnemy();
            this.enemySpawnTimer = 0;
        }

        for (let enemy of this.enemies) {
            if (enemy.active) {
                enemy.aiUpdate(this);
                enemy.updateBullets();
            }
        }

        for (let powerUp of this.powerUps) {
            powerUp.update();
        }
        this.powerUps = this.powerUps.filter(p => p.active);

        if (this.freezeTime > 0) this.freezeTime--;
        if (this.shovelTime > 0) {
            this.shovelTime--;
            if (this.shovelTime === 0) {
                this.restoreBaseWalls();
            }
        }

        this.checkCollisions();

        for (let particle of this.particles) {
            particle.update();
        }
        this.particles = this.particles.filter(p => p.active);

        this.checkGameState();
        this.updateUI();
    }

    checkCollisions() {
        const allBullets = [];
        if (this.player.active) {
            for (let bullet of this.player.bullets) {
                allBullets.push({ bullet, owner: this.player });
            }
        }
        for (let enemy of this.enemies) {
            for (let bullet of enemy.bullets) {
                allBullets.push({ bullet, owner: enemy });
            }
        }

        for (let i = 0; i < allBullets.length; i++) {
            for (let j = i + 1; j < allBullets.length; j++) {
                const b1 = allBullets[i].bullet;
                const b2 = allBullets[j].bullet;
                if (b1.active && b2.active && this.checkRectCollision(b1.getRect(), b2.getRect())) {
                    b1.active = false;
                    b2.active = false;
                    this.createExplosion((b1.x + b2.x) / 2, (b1.y + b2.y) / 2, 'small');
                }
            }
        }

        for (let { bullet, owner } of allBullets) {
            if (!bullet.active) continue;

            const corners = [
                { x: bullet.x - 4, y: bullet.y - 4 },
                { x: bullet.x + 4, y: bullet.y - 4 },
                { x: bullet.x - 4, y: bullet.y + 4 },
                { x: bullet.x + 4, y: bullet.y + 4 }
            ];

            for (let corner of corners) {
                const col = Math.floor(corner.x / CELL_SIZE);
                const row = Math.floor(corner.y / CELL_SIZE);

                if (row >= 0 && row < MAP_SIZE && col >= 0 && col < MAP_SIZE) {
                    const terrain = this.map[row][col];
                    
                    if (terrain === TERRAIN.BRICK) {
                        bullet.active = false;
                        this.map[row][col] = TERRAIN.EMPTY;
                        this.score += 5;
                        this.createExplosion(bullet.x, bullet.y, 'small');
                        break;
                    } else if (terrain === TERRAIN.STEEL) {
                        if (bullet.power >= 3) {
                            bullet.active = false;
                            this.map[row][col] = TERRAIN.EMPTY;
                            this.createExplosion(bullet.x, bullet.y, 'small');
                        } else {
                            bullet.active = false;
                            this.createExplosion(bullet.x, bullet.y, 'small');
                        }
                        break;
                    } else if (terrain === TERRAIN.BASE) {
                        bullet.active = false;
                        this.createExplosion(bullet.x, bullet.y, 'big');
                        this.gameOver('基地被摧毁！');
                        return;
                    }
                }
            }
        }

        // 子弹与玩家坦克碰撞
        for (let enemy of this.enemies) {
            for (let bullet of enemy.bullets) {
                if (!bullet.active) continue;
                if (this.player.shieldTime > 0) continue;
                
                if (this.checkRectCollision(bullet.getRect(), this.player.getRect())) {
                    bullet.active = false;
                    this.playerHit();
                    this.createExplosion(this.player.x + 18, this.player.y + 18, 'big');
                }
            }
        }

        // 子弹与敌方坦克碰撞
        for (let enemy of this.enemies) {
            if (!enemy.active) continue;
            
            for (let bullet of this.player.bullets) {
                if (!bullet.active) continue;
                
                if (this.checkRectCollision(bullet.getRect(), enemy.getRect())) {
                    bullet.active = false;
                    enemy.hp -= bullet.power;
                    
                    if (enemy.hp <= 0) {
                        enemy.active = false;
                        this.score += enemy.config.score;
                        this.enemyCount--;
                        this.createExplosion(enemy.x + 18, enemy.y + 18, 'big');
                        
                        if (enemy.isRed) {
                            this.spawnPowerUp(enemy.x, enemy.y);
                        }
                    } else {
                        this.createExplosion(bullet.x, bullet.y, 'small');
                    }
                }
            }
        }

        // 玩家与道具碰撞
        for (let powerUp of this.powerUps) {
            if (!powerUp.active) continue;
            
            if (this.checkRectCollision(this.player.getRect(), powerUp.getRect())) {
                this.applyPowerUp(powerUp);
                powerUp.active = false;
            }
        }
    }

    playerHit() {
        this.player.lives--;
        
        if (this.player.lives <= 0) {
            this.player.active = false;
            this.gameOver('生命值耗尽！');
        } else {
            this.player.respawn();
        }
    }

    spawnPowerUp(x, y) {
        const types = Object.keys(POWERUP_TYPES);
        const type = types[Math.floor(Math.random() * types.length)];
        this.powerUps.push(new PowerUp(x, y, type));
    }

    applyPowerUp(powerUp) {
        const effect = POWERUP_TYPES[powerUp.type].effect;
        
        switch(effect) {
            case 'power':
                this.player.power = Math.min(3, this.player.power + 1);
                break;
            case 'freeze':
                this.freezeTime = 300;
                break;
            case 'bomb':
                for (let enemy of this.enemies) {
                    if (enemy.active) {
                        this.createExplosion(enemy.x + 18, enemy.y + 18, 'big');
                    }
                }
                this.enemies = [];
                break;
            case 'ship':
                this.player.hasShip = true;
                break;
            case 'shield':
                this.player.shieldTime = 300;
                break;
            case 'shovel':
                this.shovelTime = 900;
                this.protectBase();
                break;
            case 'life':
                this.player.lives = Math.min(5, this.player.lives + 1);
                break;
        }
    }

    protectBase() {
        const baseX = 6;
        const baseY = 11;
        
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const row = baseY + dy;
                const col = baseX + dx;
                if (row >= 0 && row < MAP_SIZE && col >= 0 && col < MAP_SIZE) {
                    if (this.map[row][col] === TERRAIN.BRICK) {
                        this.map[row][col] = TERRAIN.STEEL;
                    }
                }
            }
        }
    }

    restoreBaseWalls() {
        const baseX = 6;
        const baseY = 11;
        
        for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
                const row = baseY + dy;
                const col = baseX + dx;
                if (row >= 0 && row < MAP_SIZE && col >= 0 && col < MAP_SIZE) {
                    if (this.map[row][col] === TERRAIN.STEEL) {
                        this.map[row][col] = TERRAIN.BRICK;
                    }
                }
            }
        }
    }

    createExplosion(x, y, type) {
        this.particles.push(new Particle(x, y, type));
    }

    checkGameState() {
        if (this.enemyCount <= 0 && this.enemies.length === 0) {
            this.win();
        }
    }

    gameOver(reason) {
        this.state = 'gameover';
        document.getElementById('gameOverReason').textContent = reason;
        document.getElementById('finalScore').textContent = this.score;
        document.getElementById('gameOverScreen').classList.remove('hidden');
    }

    win() {
        this.state = 'win';
        document.getElementById('winScore').textContent = this.score;
        document.getElementById('winScreen').classList.remove('hidden');
    }

    updateUI() {
        document.getElementById('lives').textContent = this.player ? this.player.lives : 0;
        
        let powerStr = '';
        for (let i = 0; i < (this.player ? this.player.power : 1); i++) {
            powerStr += '⭐';
        }
        document.getElementById('power').textContent = powerStr || '⭐';
        
        document.getElementById('enemies').textContent = this.enemyCount;
        document.getElementById('score').textContent = this.score;
    }

    draw() {
        this.ctx.fillStyle = '#000';
        this.ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

        this.drawMap();
        
        if (this.player && this.player.active) {
            this.player.draw(this.ctx);
        }

        for (let enemy of this.enemies) {
            enemy.draw(this.ctx);
        }

        for (let powerUp of this.powerUps) {
            powerUp.draw(this.ctx);
        }

        for (let particle of this.particles) {
            particle.draw(this.ctx);
        }

        if (this.freezeTime > 0) {
            this.ctx.fillStyle = 'rgba(0, 255, 255, 0.3)';
            this.ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);
            
            this.ctx.font = '24px Arial';
            this.ctx.fillStyle = '#00ffff';
            this.ctx.textAlign = 'center';
            this.ctx.fillText('时间冻结!', CANVAS_SIZE / 2, 50);
        }
    }

    drawMap() {
        for (let row = 0; row < MAP_SIZE; row++) {
            for (let col = 0; col < MAP_SIZE; col++) {
                const terrain = this.map[row][col];
                const x = col * CELL_SIZE;
                const y = row * CELL_SIZE;

                switch(terrain) {
                    case TERRAIN.BRICK:
                        this.ctx.fillStyle = '#8B4513';
                        this.ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);
                        this.ctx.strokeStyle = '#654321';
                        this.ctx.strokeRect(x, y, CELL_SIZE, CELL_SIZE);
                        this.ctx.fillStyle = '#a0522d';
                        this.ctx.fillRect(x + 5, y + 5, CELL_SIZE - 10, CELL_SIZE - 10);
                        break;
                    case TERRAIN.STEEL:
                        this.ctx.fillStyle = '#888';
                        this.ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);
                        this.ctx.strokeStyle = '#666';
                        this.ctx.lineWidth = 2;
                        this.ctx.strokeRect(x + 2, y + 2, CELL_SIZE - 4, CELL_SIZE - 4);
                        this.ctx.strokeRect(x + 8, y + 8, CELL_SIZE - 16, CELL_SIZE - 16);
                        break;
                    case TERRAIN.FOREST:
                        this.ctx.fillStyle = '#228B22';
                        for (let i = 0; i < 5; i++) {
                            const ox = Math.random() * 30 + 5;
                            const oy = Math.random() * 30 + 5;
                            this.ctx.beginPath();
                            this.ctx.moveTo(x + ox, y + oy - 10);
                            this.ctx.lineTo(x + ox + 5, y + oy);
                            this.ctx.lineTo(x + ox - 5, y + oy);
                            this.ctx.fill();
                        }
                        break;
                    case TERRAIN.WATER:
                        this.ctx.fillStyle = '#0000CD';
                        this.ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);
                        this.ctx.fillStyle = '#4169E1';
                        this.ctx.fillRect(x + 5, y + 10, 15, 5);
                        this.ctx.fillRect(x + 20, y + 25, 15, 5);
                        break;
                    case TERRAIN.BASE:
                        this.ctx.fillStyle = '#333';
                        this.ctx.fillRect(x, y, CELL_SIZE, CELL_SIZE);
                        
                        this.ctx.fillStyle = '#FFD700';
                        this.ctx.font = 'bold 20px Arial';
                        this.ctx.textAlign = 'center';
                        this.ctx.textBaseline = 'middle';
                        this.ctx.fillText('🏰', x + CELL_SIZE/2, y + CELL_SIZE/2);
                        break;
                }
            }
        }
    }

    gameLoop() {
        if (this.state !== 'playing') {
            this.loopRunning = false;
            return;
        }
        
        this.update();
        this.draw();
        requestAnimationFrame(() => this.gameLoop());
    }
}

const game = new Game();
