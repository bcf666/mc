(function () {
  // MiniCraft — 全局命名空间
  window.MC = window.MC || {};

  // ======== 世界与玩家常量 ========
  MC.CONST = {
    WORLD_SIZE: 48,      // 水平方向 48x48 格
    WORLD_MIN_Y: 0,
    WORLD_MAX_Y: 32,    // 垂直方向最大 32 格
    WATER_LEVEL: 12,    // 水面高度
    SPAWN_OFFSET_Y: 2,

    PLAYER_WIDTH: 0.6,
    PLAYER_HEIGHT: 1.8,
    PLAYER_EYE_HEIGHT: 1.62,

    WALK_SPEED: 4.3,    // 单位 / 秒
    SPRINT_MULT: 1.55,
    JUMP_VY: 8.0,
    GRAVITY: 24.0,
    MAX_FALL: -40.0,

    REACH_DISTANCE: 6.0,
    BLOCK_SIZE: 1,

    FOG_COLOR: 0x9ec6f3,
    SKY_COLOR: 0x87ceeb,
  };

  // ======== 方块类型 ID ========
  MC.BLOCK = {
    AIR:    0,
    GRASS:  1,
    DIRT:   2,
    STONE:  3,
    SAND:   4,
    WOOD:   5,
    LEAVES: 6,
    GLASS:  7,
    PLANKS: 8,
    BRICK:  9,
    TNT:   10,
    WATER: 11,
    SNOW:  12,
    COBBLE:13,
  };

  // ======== 每种方块的属性（名称、是否实心、是否透明） ========
  MC.BLOCK_INFO = {
    0:  { name: '空气',   solid: false, transparent: true,  render: false },
    1:  { name: '草地',   solid: true,  transparent: false, render: true  },
    2:  { name: '泥土',   solid: true,  transparent: false, render: true  },
    3:  { name: '石头',   solid: true,  transparent: false, render: true  },
    4:  { name: '沙子',   solid: true,  transparent: false, render: true  },
    5:  { name: '木头',   solid: true,  transparent: false, render: true  },
    6:  { name: '树叶',   solid: true,  transparent: true,  render: true  },
    7:  { name: '玻璃',   solid: true,  transparent: true,  render: true  },
    8:  { name: '木板',   solid: true,  transparent: false, render: true  },
    9:  { name: '砖块',   solid: true,  transparent: false, render: true  },
    10: { name: 'TNT',    solid: true,  transparent: false, render: true  },
    11: { name: '水',     solid: false, transparent: true,  render: true  },
    12: { name: '雪',     solid: true,  transparent: false, render: true  },
    13: { name: '圆石',   solid: true,  transparent: false, render: true  },
  };

  // ======== 物品栏方块顺序 ========
  MC.HOTBAR_BLOCKS = [
    MC.BLOCK.GRASS,
    MC.BLOCK.DIRT,
    MC.BLOCK.STONE,
    MC.BLOCK.COBBLE,
    MC.BLOCK.SAND,
    MC.BLOCK.WOOD,
    MC.BLOCK.PLANKS,
    MC.BLOCK.LEAVES,
    MC.BLOCK.BRICK,
    MC.BLOCK.GLASS,
    MC.BLOCK.TNT,
    MC.BLOCK.SNOW,
  ];
})();
