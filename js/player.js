(function () {
  // MiniCraft — 玩家（AABB 物理 + 跳跃/重力）
  const C = MC.CONST;
  const B = MC.BLOCK;

  class Player {
    constructor(world) {
      this.world = world;

      this.width = C.PLAYER_WIDTH;
      this.height = C.PLAYER_HEIGHT;

      // 位置：以玩家 AABB 底部中心为准
      const sx = world.size / 2;
      const sz = world.size / 2;
      const sy = world.getHeight(Math.floor(sx), Math.floor(sz)) + 1 + C.SPAWN_OFFSET_Y;
      this.position = new THREE.Vector3(sx, sy, sz);

      this.velocity = new THREE.Vector3(0, 0, 0);

      // 视角：yaw (绕 Y 轴), pitch (绕 X 轴)
      this.yaw = 0;
      this.pitch = 0;

      this.onGround = false;
      this.isSprinting = false;

      // 眼睛位置（供相机 & raycast 使用）
      this.eyeOffset = C.PLAYER_EYE_HEIGHT;
    }

    getEyePosition() {
      return new THREE.Vector3(
        this.position.x,
        this.position.y + this.eyeOffset,
        this.position.z,
      );
    }

    // 返回玩家 AABB 由 position 定义的 min/max
    _aabb(pos) {
      const hw = this.width / 2;
      return {
        minX: pos.x - hw,
        maxX: pos.x + hw,
        minY: pos.y,
        maxY: pos.y + this.height,
        minZ: pos.z - hw,
        maxZ: pos.z + hw,
      };
    }

    // 检查 AABB 是否与任何实心方块相交
    _collides(aabb) {
      const wx0 = Math.floor(aabb.minX);
      const wx1 = Math.floor(aabb.maxX - 1e-4);
      const wy0 = Math.floor(aabb.minY);
      const wy1 = Math.floor(aabb.maxY - 1e-4);
      const wz0 = Math.floor(aabb.minZ);
      const wz1 = Math.floor(aabb.maxZ - 1e-4);

      for (let x = wx0; x <= wx1; x++) {
        for (let y = wy0; y <= wy1; y++) {
          for (let z = wz0; z <= wz1; z++) {
            if (this.world.isSolid(x, y, z)) return true;
          }
        }
      }
      return false;
    }

    // 按轴分步移动：先 x，再 z，最后 y
    update(dt, input) {
      // 水平方向输入
      let moveX = 0, moveZ = 0;
      if (input.forward) moveZ += 1;
      if (input.backward) moveZ -= 1;
      if (input.left) moveX -= 1;
      if (input.right) moveX += 1;

      const len = Math.hypot(moveX, moveZ);
      if (len > 0) { moveX /= len; moveZ /= len; }

      // 依据 yaw 将玩家的"前/后/左/右"映射到世界坐标
      // 我们定义 yaw=0 时，前方为 -Z 方向
      const cosY = Math.cos(this.yaw);
      const sinY = Math.sin(this.yaw);
      const worldDX = moveX * cosY + moveZ * sinY;
      const worldDZ = -moveX * sinY + moveZ * cosY;

      const speed = C.WALK_SPEED * (this.isSprinting ? C.SPRINT_MULT : 1);
      this.velocity.x = worldDX * speed;
      this.velocity.z = worldDZ * speed;

      // 重力
      this.velocity.y -= C.GRAVITY * dt;
      if (this.velocity.y < C.MAX_FALL) this.velocity.y = C.MAX_FALL;

      // 跳跃
      if (input.jump && this.onGround) {
        this.velocity.y = C.JUMP_VY;
        this.onGround = false;
      }

      // 应用运动 —— 分轴
      this._moveAxis('x', this.velocity.x * dt);
      this._moveAxis('z', this.velocity.z * dt);
      this.onGround = false;
      this._moveAxis('y', this.velocity.y * dt);

      // 掉出世界下方：传送回出生点
      if (this.position.y < -5) {
        const sx = this.world.size / 2;
        const sz = this.world.size / 2;
        const sy = this.world.getHeight(Math.floor(sx), Math.floor(sz)) + 1 + C.SPAWN_OFFSET_Y;
        this.position.set(sx, sy, sz);
        this.velocity.set(0, 0, 0);
      }
    }

    _moveAxis(axis, delta) {
      if (delta === 0) return;
      // 先尝试整步
      const trial = this.position.clone();
      trial[axis] += delta;

      const aabb = this._aabb(trial);
      if (!this._collides(aabb)) {
        this.position[axis] = trial[axis];
        return;
      }

      // 若撞到方块：处理 y 轴的落地/撞顶
      if (axis === 'y') {
        if (delta < 0) {
          // 向下运动 —— 落地
          this.position.y = Math.ceil(aabb.minY) - 1e-4;
          this.velocity.y = 0;
          this.onGround = true;
        } else {
          // 向上撞到天花板
          this.position.y = Math.floor(aabb.maxY) - this.height - 1e-4;
          this.velocity.y = 0;
        }
      } else {
        // 水平方向 —— 贴墙停住
        this.velocity[axis] = 0;
      }
    }

    // 从玩家眼睛出发，做 DDA voxel raycast，返回 { block, normal } 或 null
    raycast(maxDist) {
      const origin = this.getEyePosition();
      const cosP = Math.cos(this.pitch);
      const dir = new THREE.Vector3(
        Math.sin(this.yaw) * cosP,
        Math.sin(this.pitch),
        -Math.cos(this.yaw) * cosP,
      ).normalize();

      // DDA voxel traversal (Amanatides & Woo)
      let x = Math.floor(origin.x);
      let y = Math.floor(origin.y);
      let z = Math.floor(origin.z);

      const stepX = dir.x > 0 ? 1 : -1;
      const stepY = dir.y > 0 ? 1 : -1;
      const stepZ = dir.z > 0 ? 1 : -1;

      const tDeltaX = Math.abs(1 / (dir.x || 1e-9));
      const tDeltaY = Math.abs(1 / (dir.y || 1e-9));
      const tDeltaZ = Math.abs(1 / (dir.z || 1e-9));

      function tMax(orig, axis, step, voxel) {
        const next = step > 0 ? voxel + 1 : voxel;
        const delta = next - orig;
        return axis === 0 ? delta / (dir.x || 1e-9)
             : axis === 1 ? delta / (dir.y || 1e-9)
             : delta / (dir.z || 1e-9);
      }
      let tMaxX = tMax(origin.x, 0, stepX, x);
      let tMaxY = tMax(origin.y, 1, stepY, y);
      let tMaxZ = tMax(origin.z, 2, stepZ, z);
      if (tMaxX < 0) tMaxX = 0;
      if (tMaxY < 0) tMaxY = 0;
      if (tMaxZ < 0) tMaxZ = 0;

      let normal = { x: 0, y: 0, z: 0 };
      let t = 0;

      for (let i = 0; i < 64; i++) {
        if (this.world.isSolid(x, y, z)) {
          return {
            block: { x, y, z },
            normal,
            distance: t,
          };
        }
        if (tMaxX < tMaxY) {
          if (tMaxX < tMaxZ) {
            x += stepX; t = tMaxX; tMaxX += tDeltaX;
            normal = { x: -stepX, y: 0, z: 0 };
          } else {
            z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ;
            normal = { x: 0, y: 0, z: -stepZ };
          }
        } else {
          if (tMaxY < tMaxZ) {
            y += stepY; t = tMaxY; tMaxY += tDeltaY;
            normal = { x: 0, y: -stepY, z: 0 };
          } else {
            z += stepZ; t = tMaxZ; tMaxZ += tDeltaZ;
            normal = { x: 0, y: 0, z: -stepZ };
          }
        }
        if (t > maxDist) break;
      }
      return null;
    }
  }

  MC.Player = Player;
})();
