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
  flash: 1.0,        // 闪光强度 | Flash intensity
  shake: 1.0,        // 镜头震动 | Camera shake
  volume: 0.8,
  slow: 0.2,         // 慢放倍率 | Slow-motion rate
  showRange: false,
};
export const P = { ...DEFAULTS };
