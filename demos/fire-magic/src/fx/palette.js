// 火焰颜色。亮度来自模拟，这里只决定“薄的地方”和“厚的地方”各偏什么颜色。
// Flame colours. Brightness comes from the simulation; this only sets the hue of thin and thick parts of the fire.
// 出处（章号）| Sources (chapters)：玫炎 嫣红 734、773、1314；普通火焰 赤红 786；曾广烈 金色 1266；瑞迪 森绿 1114
export const FIRES = [
  { id: 'crimson', zh: '赤红', en: 'Crimson', edge: [1, .050, .008], core: [1, .205, .028], light: [1, .25, .055] },
  { id: 'rose', zh: '玫炎·嫣红', en: 'Rose Flame', edge: [1, .024, .042], core: [1, .145, .108], light: [1, .11, .085] },
  { id: 'gold', zh: '金焰', en: 'Golden', edge: [1, .30, .020], core: [1, .66, .17], light: [1, .52, .13] },
  { id: 'green', zh: '森绿', en: 'Deep green', edge: [.008, .34, .050], core: [.115, .80, .10], light: [.10, 1, .20] },
];
export const GLSL_FIRE = /* glsl */`
uniform vec3 uEdge, uCore;
// x：沿视线累加的亮度。薄处是边缘色，厚处转成芯色，再由调色把最亮处推向黄白 | x: brightness added up along the ray. Thin parts take the edge hue, thick parts the core hue; tone mapping then pushes the brightest areas to yellow-white
vec3 fireCol(float x){ return mix(uEdge,uCore,smoothstep(.05,.95,x))*x; }
`;
