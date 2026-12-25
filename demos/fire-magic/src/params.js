// 所有可调数值都在这里。以后改手感、改范围，只动这个文件（或在演示里按 Tab）。 | All tunable values live here. To change the feel or the range, edit only this file (or press Tab in the demo).
export const DEFAULTS = {
  coreR: 1.0,        // 中心火球半径（米）。直径 2 米：满伤区 | Central fireball radius (m). 2 m across: the full-damage zone
  outerR: 3.0,       // 火浪外圈半径（米）：原著第 60 章“方圆三米” | Outer radius of the fire rings (m): "three meters around" in chapter 60 of the novel
  castTime: 1.5,     // 释放时间（秒）：3 初学 / 1.5 熟练 / 0.3 瞬发 | Cast time (s): 3 beginner / 1.5 skilled / 0.3 instant
  speed: 45,         // 飞行速度（米/秒） | Flight speed (m/s)
  range: 100,        // 最远飞行距离（米），到头自动引爆 | Maximum flight distance (m); detonates automatically at the end
  gravity: 7,        // 弹道下坠 | Downward pull on the trajectory
  push: 11,          // 冲击力：贴着爆心时的初速度（米/秒） | Blast force: initial speed when right at the blast center (m/s)
  pushRange: 1.7,    // 冲击波作用半径 = 外圈半径 × 这个数 | Shockwave radius = outer radius x this value
  hush: 0.16,        // 落点到爆炸之间那一下“安静”（秒） | The brief "hush" between landing and exploding (s)
  detonate: 'contact', // contact 碰到就炸 / manual 握拳才炸 | contact = explodes on touch / manual = explodes only when the fist is clenched
  // 天焰葬礼 | Skyfire Burial
  skyCast: 3.2,      // 画完 343 颗星子的时间（秒）：高阶要慢慢画，会被打断（734、773 章） | Seconds to draw all 343 stars: slow and interruptible for an advanced spell (ch. 734, 773)
  skyH: 52,          // 火云高度（米）：越高盖得越广 | Cloud height (m): the higher, the wider it covers
  skyR: 100,         // 火雨覆盖半径（米）：1488、1498 章约 200 米宽 | Radius covered by the rain (m): about 200 m across in ch. 1488 and 1498
  rainT: 9,          // 一次推上天的火能下多久（秒）；按住左键可以一直续 | How long one push keeps raining (s); hold the left button to keep it going
  rainK: 1,          // 火雨密度 | Rain density
  dropS: 1,          // 火滴大小：默认拳头大（651 章） | Drop size: fist-sized by default (ch. 651)
  seaT: 12,          // 火海烧多久（秒） | How long the sea of fire burns (s)
  flameH: 13,        // 火海里火焰高度（米）：901 章“十几米” | Flame height in the sea of fire (m): "over ten metres" in ch. 901
  stoneR: 6,         // 地狱火石半径（米） | Radius of the Hellfire stone (m)
  stoneW: 75,        // 地狱火冲击波半径（米）：1114 章盖住半个 300 米的场地 | Radius of the Hellfire shockwave (m): covers half of a 300 m arena in ch. 1114
  swordL: 13,        // 炎剑长度（米） | Length of a flame sword (m)
  swordW: 40,        // 炎剑落点散布半径（米） | Radius over which the swords land (m)
  swordC: 11,        // 剑冕半径（米） | Radius of the sword-crown (m)
  fire: 0,           // 火焰颜色：0 赤红 1 玫炎 2 金焰 3 森绿 | Fire colour: 0 crimson, 1 rose, 2 gold, 3 deep green
  flash: 1.0,        // 闪光强度 | Flash intensity
  shake: 1.0,        // 镜头震动 | Camera shake
  volume: 0.8,
  slow: 0.2,         // 慢放倍率 | Slow-motion rate
  showRange: false,
};
export const P = { ...DEFAULTS };
