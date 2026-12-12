import { createDotGrid, sampleDotTargets } from './dotMatrixField';

type Canvas = CanvasRenderingContext2D;
type Point = [number, number];

function gradient(ctx: Canvas, from: Point, to: Point, colors: string[]) {
  const paint = ctx.createLinearGradient(...from, ...to);
  colors.forEach((color, index) => paint.addColorStop(index / (colors.length - 1), color));
  return paint;
}

// A rounded isometric tile. The same front profile defines the bevel and the side wall.
function frontEdge(path: Path2D, y: number) {
  path.bezierCurveTo(-178, y + 6, -174, y + 10, -166, y + 14);
  path.lineTo(-24, y + 89);
  path.quadraticCurveTo(0, y + 102, 24, y + 89);
  path.lineTo(166, y + 14);
  path.bezierCurveTo(174, y + 10, 178, y + 6, 178, y);
}

function tile(y: number) {
  const path = new Path2D();
  path.moveTo(-178, y);
  frontEdge(path, y);
  path.bezierCurveTo(178, y - 6, 174, y - 10, 166, y - 14);
  path.lineTo(24, y - 89);
  path.quadraticCurveTo(0, y - 102, -24, y - 89);
  path.lineTo(-166, y - 14);
  path.bezierCurveTo(-174, y - 10, -178, y - 6, -178, y);
  return path;
}

function layer(ctx: Canvas, y: number, blue: boolean, dark: boolean) {
  ctx.save();
  ctx.translate(0, y);
  const wall = new Path2D();
  wall.moveTo(-178, 0);
  wall.lineTo(-178, 34);
  frontEdge(wall, 34);
  wall.lineTo(178, 0);
  wall.closePath();
  // Fill the lower face and bridge the gap to the top face.
  ctx.shadowColor = blue ? '#0969da42' : '#24292f29';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 22;
  ctx.fillStyle = gradient(
    ctx,
    [-178, 0],
    [178, 0],
    blue
      ? ['#0550ae', '#218bff', '#0969da', '#033d8b', '#0969da']
      : ['#8c959f', '#d0d7de', '#afb8c1', '#6e7781', '#afb8c1']
  );
  ctx.fill(wall);
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = blue ? '#a4e7ff' : '#ffffffd0';
  ctx.stroke(wall);
  const face = tile(0);
  const glass = dark ? ['#57606a', '#c9d1d9', '#6e7681'] : ['#d0d7de', '#f6f8fa', '#d0d7de'];
  ctx.fillStyle = gradient(
    ctx,
    [-75, -95],
    [80, 102],
    blue ? ['#0969da', '#54aeff', '#0550ae'] : glass
  );
  ctx.fill(face);
  ctx.lineWidth = 3;
  ctx.strokeStyle = blue ? '#8bdcff' : '#ffffff';
  ctx.stroke(face);

  ctx.save();
  ctx.scale(0.94, 0.94);
  ctx.strokeStyle = blue ? '#b7eaff99' : '#639df54d';
  ctx.lineWidth = 1;
  ctx.stroke(face);
  ctx.restore();

  for (const offset of [5, 29]) {
    const bevel = new Path2D();
    bevel.moveTo(-178, offset);
    frontEdge(bevel, offset);
    ctx.strokeStyle = offset === 5 ? '#ffffffb0' : '#efffff66';
    ctx.stroke(bevel);
  }
  ctx.transform(1, 0.53, 0, 1, -144, 43);
  ctx.fillStyle = blue ? '#d2ffff' : '#397dff';
  ctx.shadowColor = blue ? '#74ffff' : '#528eff';
  ctx.shadowOffsetY = 0;
  ctx.shadowBlur = 6;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.arc(i * 13, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function node(ctx: Canvas, x: number, y: number, size: number, blue: boolean) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  ctx.fillStyle = blue ? '#218bff' : '#afb8c1';
  ctx.shadowColor = '#296ce94a';
  ctx.shadowOffsetY = 12;
  ctx.shadowBlur = 18;
  ctx.fill(new Path2D('M-1 0 L0 .53 1 0 1 -1.16 -1 -1.16 Z'));
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = blue ? '#0550ae' : '#8c959f';
  ctx.fill(new Path2D('M0 .53 L1 0 1 -1.16 0 -.63 Z'));
  ctx.fillStyle = blue ? '#79c0ff' : '#f6f8fa';
  ctx.fill(new Path2D('M-1 -1.16 L0 -1.69 1 -1.16 0 -.63 Z'));
  ctx.restore();
}

function routes(ctx: Canvas, dark: boolean) {
  const paths: Point[][] = [
    [
      [-425, 119],
      [-264, 204],
      [-264, 267],
      [-110, 349],
    ],
    [
      [-405, 353],
      [-328, 312],
      [-231, 364],
      [-102, 296],
    ],
    [
      [-402, 502],
      [-284, 439],
      [-208, 479],
      [-73, 407],
    ],
    [
      [-223, 623],
      [-124, 570],
      [-124, 502],
      [0, 436],
    ],
    [
      [-235, 103],
      [-98, 176],
      [-98, 240],
    ],
    [
      [434, 123],
      [290, 199],
      [290, 242],
      [125, 329],
    ],
    [
      [220, 112],
      [220, 214],
      [125, 264],
    ],
    [
      [448, 344],
      [337, 285],
      [219, 348],
      [119, 295],
    ],
    [
      [437, 491],
      [273, 404],
      [210, 437],
      [63, 359],
    ],
    [
      [216, 614],
      [160, 584],
      [160, 495],
      [46, 434],
    ],
    [
      [60, 626],
      [60, 525],
      [0, 493],
    ],
  ];
  ctx.save();
  ctx.lineWidth = 1.6;
  ctx.strokeStyle = dark ? '#58a6ff99' : '#54aeffbd';
  for (const points of paths) {
    ctx.beginPath();
    ctx.moveTo(...points[0]);
    for (let i = 1; i < points.length - 1; i++) {
      ctx.arcTo(...points[i], ...points[i + 1], 14);
    }
    ctx.lineTo(...points[points.length - 1]);
    ctx.stroke();
  }
  for (const [x, y] of [
    [-264, 239],
    [-255, 454],
    [-124, 534],
    [220, 156],
    [290, 220],
    [373, 304],
    [160, 555],
    [-283, 336],
  ]) {
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#218bff';
    ctx.fill();
    ctx.strokeStyle = '#e2f5ff';
    ctx.stroke();
  }
  ctx.restore();
}

export function paintGateway(canvas: HTMLCanvasElement, dark: boolean) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const scale = 2;
  canvas.width = 760 * scale;
  canvas.height = 620 * scale;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const grid = createDotGrid(760, 620, { pitch: 16 });
  const targets = new Float32Array(grid.columns * grid.rows);
  sampleDotTargets(grid, 4, targets);
  ctx.fillStyle = dark ? '#79c0ff' : '#6e7781';
  targets.forEach((alpha, i) => {
    ctx.globalAlpha = alpha * 0.65;
    ctx.fillRect(grid.xs[i], grid.ys[i], 2, 2);
  });
  ctx.globalAlpha = 1;
  ctx.translate(380, 0);
  routes(ctx, dark);
  node(ctx, -235, 103, 17, false);
  node(ctx, 220, 112, 23, true);
  node(ctx, -297, 315, 27, true);
  node(ctx, 299, 321, 14, false);
  node(ctx, 273, 404, 21, false);
  node(ctx, -206, 482, 18, false);
  node(ctx, 160, 509, 12, true);
  layer(ctx, 388, false, dark);
  layer(ctx, 286, true, dark);
  layer(ctx, 184, false, dark);

  // The prompt follows the same projection as the floating glass surface.
  ctx.translate(0, 184);
  ctx.transform(1, 0.53, -1, 0.53, 0, 0);
  ctx.strokeStyle = gradient(ctx, [-46, -22], [46, 26], ['#218bff', '#0550ae']);
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke(new Path2D('M-39 -25 L-13 0 -39 25 M6 25 H43'));
}
