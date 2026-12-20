import Phaser from 'phaser';
import {
  TALISMAN_DEMO_SCORING,
  TALISMAN_TRACE_RULES,
  TALISMAN_TRACE_TEMPLATE,
} from './data/talisman-trace-template.js';

const W = 1280;
const H = 720;
const FONT = '"Microsoft YaHei", "Noto Sans CJK SC", monospace';
const COLORS = Object.freeze({
  ink: 0x100b0a,
  panel: 0x241a16,
  paper: 0xd7caa8,
  text: 0xe8e0cd,
  muted: 0xb7a58e,
  amber: 0xe2b86f,
  mint: 0xa5cbb6,
  guide: 0xcda96f,
  stroke: 0xc9a5e5,
  startMarker: 0x72d7a0,
  endMarker: 0xf08b7d,
});

const BOARD = Object.freeze({ x: 340, y: 190, width: 600, height: 390, insetX: 88, insetY: 62 });
const clamp = (value, minimum, maximum) => Math.max(minimum, Math.min(maximum, value));

function pointDistance(left, right) {
  return Math.hypot(left.x - right.x, left.y - right.y);
}

function distanceToSegment(point, start, end) {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const lengthSquared = dx * dx + dy * dy;
  if (!lengthSquared) return pointDistance(point, start);
  const t = clamp(((point.x - start.x) * dx + (point.y - start.y) * dy) / lengthSquared, 0, 1);
  return pointDistance(point, { x: start.x + t * dx, y: start.y + t * dy });
}

function distanceToPolyline(point, points) {
  if (points.length <= 1) return points[0] ? pointDistance(point, points[0]) : Infinity;
  let minimum = Infinity;
  for (let index = 1; index < points.length; index += 1) {
    minimum = Math.min(minimum, distanceToSegment(point, points[index - 1], points[index]));
  }
  return minimum;
}

function samplePolyline(points, stepsPerSegment = 24) {
  const samples = [];
  for (let index = 1; index < points.length; index += 1) {
    const start = points[index - 1];
    const end = points[index];
    for (let step = 0; step < stepsPerSegment; step += 1) {
      const ratio = step / stepsPerSegment;
      samples.push({ x: start.x + (end.x - start.x) * ratio, y: start.y + (end.y - start.y) * ratio });
    }
  }
  if (points.length) samples.push(points[points.length - 1]);
  return samples;
}

function roundedPercent(value) {
  return Math.round(clamp(value, 0, 1) * 100);
}

export class TalismanDrawingScene extends Phaser.Scene {
  constructor() {
    super('talisman-drawing');
  }

  create(data = {}) {
    this.onComplete = data.onComplete;
    this.demoMode = Boolean(data.demoMode);
    this.template = data.template || TALISMAN_TRACE_TEMPLATE;
    this.tracedStrokes = [];
    this.currentStroke = null;
    this.activePointerId = null;
    this.resultMetrics = null;
    this.drawBackground();
    this.drawHeader();
    this.drawBoard();
    this.drawFooter();
    this.bindInput();
    this.refreshStatus();
  }

  drawBackground() {
    this.add.rectangle(W / 2, H / 2, W, H, COLORS.ink).setDepth(0);
    this.add.rectangle(W / 2, H / 2, W - 44, H - 44, 0x17110f)
      .setStrokeStyle(2, 0x896747, 0.9).setDepth(1);
    this.add.rectangle(W / 2, H / 2, W - 64, H - 64, 0x11181d, 0.98)
      .setStrokeStyle(1, 0x58625e, 0.85).setDepth(1);
  }

  drawHeader() {
    this.add.text(76, 52, '画符练习', {
      fontFamily: FONT, fontSize: '28px', color: '#d7caa8', fontStyle: 'bold',
    }).setDepth(2);
    this.add.text(78, 96, '试作阴阳鱼符样 · 笔画样式待定稿', {
      fontFamily: FONT, fontSize: '14px', color: '#b7a58e',
    }).setDepth(2);
    this.statusText = this.add.text(78, 136, '', {
      fontFamily: FONT, fontSize: '16px', color: '#e8e0cd',
    }).setDepth(2);
    this.add.text(1200, 62, '墨迹练习', {
      fontFamily: FONT, fontSize: '13px', color: '#e2b86f',
    }).setOrigin(1, 0).setDepth(2);
    this.add.text(78, 164, '金色 = 外圈　·　紫色 = S 线　·　绿实心点 = 起点　·　红空心圈 = 终点　·　箭头 = 方向', {
      fontFamily: FONT, fontSize: '13px', color: '#b7a58e',
    }).setDepth(2);
  }

  drawBoard() {
    this.add.rectangle(W / 2, BOARD.y + BOARD.height / 2, BOARD.width, BOARD.height, 0x171e20)
      .setStrokeStyle(2, 0x896747, 0.95).setDepth(2);
    this.add.rectangle(W / 2, BOARD.y + BOARD.height / 2, BOARD.width - 18, BOARD.height - 18, 0x1d241f)
      .setStrokeStyle(1, 0x58625e, 0.8).setDepth(2);
    this.guideGraphics = this.add.graphics().setDepth(3);
    this.strokeGraphics = this.add.graphics().setDepth(4);
    this.drawGuide();
    this.boardZone = this.add.zone(BOARD.x, BOARD.y, BOARD.width, BOARD.height)
      .setOrigin(0).setDepth(5).setInteractive({ useHandCursor: true });
    this.boardZone.setData('drawing-board', true);
  }

  drawGuide() {
    this.boardLabels?.forEach((label) => label.destroy());
    this.boardLabels = [];
    this.guideGraphics.clear();
    const activeIndex = this.tracedStrokes.length;
    const stroke = this.template.strokes[activeIndex];
    if (stroke) {
      const index = activeIndex;
      const points = stroke.points.map((point) => this.templatePoint(point));
      const strokeColor = stroke.tone === 'violet' ? COLORS.stroke : COLORS.guide;
      this.guideGraphics.lineStyle(12, strokeColor, 0.62);
      for (let pointIndex = 1; pointIndex < points.length; pointIndex += 1) {
        this.guideGraphics.lineBetween(points[pointIndex - 1].x, points[pointIndex - 1].y, points[pointIndex].x, points[pointIndex].y);
      }
      const first = points[0];
      const last = points[points.length - 1];
      this.drawDirectionArrows(points, strokeColor, stroke.closed ? 3 : 2);
      if (stroke.closed) {
        this.guideGraphics.lineStyle(3, COLORS.endMarker, 1).strokeCircle(last.x, last.y, 12);
        this.guideGraphics.fillStyle(COLORS.startMarker, 1).fillCircle(first.x, first.y, 6);
      } else {
        this.guideGraphics.fillStyle(COLORS.startMarker, 1).fillCircle(first.x, first.y, 9);
        this.guideGraphics.lineStyle(3, COLORS.endMarker, 1).strokeCircle(last.x, last.y, 9);
      }
      const label = this.add.text(
        first.x - (stroke.closed ? 38 : 25),
        first.y - 32,
        stroke.closed ? `${index + 1} 起/终` : `${index + 1} 起`,
        { fontFamily: FONT, fontSize: '14px', color: stroke.closed ? '#e8e0cd' : '#72d7a0', fontStyle: 'bold' },
      ).setOrigin(0.5).setDepth(6);
      this.boardLabels.push(label);
      if (!stroke.closed) {
        const endLabel = this.add.text(last.x + 14, last.y - 7, '终', {
          fontFamily: FONT, fontSize: '12px', color: '#f08b7d', fontStyle: 'bold',
        }).setOrigin(0, 0.5).setDepth(6);
        this.boardLabels.push(endLabel);
      }
    }
    this.template.eyes?.forEach((eye) => {
      const { x, y } = this.templatePoint(eye.point);
      const fill = eye.tone === 'dark' ? COLORS.stroke : COLORS.paper;
      this.guideGraphics.fillStyle(fill, 0.95).fillCircle(x, y, 9);
      this.guideGraphics.lineStyle(2, COLORS.guide, 0.9).strokeCircle(x, y, 9);
    });
  }

  drawDirectionArrows(points, color = COLORS.amber, count = 2) {
    for (let arrowIndex = 1; arrowIndex <= count; arrowIndex += 1) {
      this.drawDirectionArrow(points, color, arrowIndex / (count + 1));
    }
  }

  drawDirectionArrow(points, color, ratio) {
    if (points.length < 5) return;
    const index = Math.floor((points.length - 1) * ratio);
    const before = points[index - 2];
    const tip = points[index];
    const after = points[index + 2];
    const dx = after.x - before.x;
    const dy = after.y - before.y;
    const length = Math.hypot(dx, dy) || 1;
    const unitX = dx / length;
    const unitY = dy / length;
    const baseX = tip.x - unitX * 15;
    const baseY = tip.y - unitY * 15;
    const wingX = -unitY * 8;
    const wingY = unitX * 8;
    this.guideGraphics.lineStyle(3, color, 1)
      .lineBetween(tip.x, tip.y, baseX + wingX, baseY + wingY)
      .lineBetween(tip.x, tip.y, baseX - wingX, baseY - wingY);
  }

  drawFooter() {
    this.progressText = this.add.text(76, 604, '', {
      fontFamily: FONT, fontSize: '14px', color: '#b7a58e',
    }).setDepth(2);
    this.instructionText = this.add.text(76, 634, '', {
      fontFamily: FONT, fontSize: '13px', color: '#b7a58e',
    }).setDepth(2);
    this.makeButton(830, 620, 150, 48, '结束练习', () => this.finishPractice(), COLORS.amber);
    this.makeButton(1000, 620, 150, 48, '返回制符台', () => this.cancelPractice(), COLORS.muted);
    this.keyboardHint = this.add.text(1200, 682, 'Enter：结束练习　Esc：返回', {
      fontFamily: FONT, fontSize: '12px', color: '#a8a798',
    }).setOrigin(1, 1).setDepth(2);
  }

  makeButton(x, y, width, height, label, onClick, accent) {
    const background = this.add.rectangle(x + width / 2, y + height / 2, width, height, 0x241a16, 0.98)
      .setStrokeStyle(2, 0x896747, 0.9).setDepth(10);
    const highlight = this.add.graphics().setDepth(11);
    const text = this.add.text(x + width / 2, y + height / 2, label, {
      fontFamily: FONT, fontSize: '16px', color: '#e8e0cd', fontStyle: 'bold',
    }).setOrigin(0.5).setDepth(12);
    const zone = this.add.zone(x, y, width, height).setOrigin(0).setDepth(13)
      .setInteractive({ useHandCursor: true });
    const paint = (hovered) => {
      highlight.clear();
      if (hovered) {
        highlight.lineStyle(2, accent, 1).strokeRect(x + 4, y + 4, width - 8, height - 8);
        text.setColor('#fff2d2');
      } else text.setColor('#e8e0cd');
    };
    zone.on('pointerover', () => paint(true));
    zone.on('pointerout', () => paint(false));
    zone.on('pointerdown', () => onClick());
    background.setData('button-zone', zone);
    return zone;
  }

  templatePoint([x, y]) {
    return {
      x: BOARD.x + BOARD.insetX + x * (BOARD.width - BOARD.insetX * 2),
      y: BOARD.y + BOARD.insetY + y * (BOARD.height - BOARD.insetY * 2),
    };
  }

  bindInput() {
    this.input.on('pointerdown', (pointer) => this.beginStroke(pointer));
    this.input.on('pointermove', (pointer) => this.extendStroke(pointer));
    this.input.on('pointerup', (pointer) => this.endStroke(pointer));
    this.input.keyboard?.on('keydown', (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        this.cancelPractice();
      }
      if (event.key === 'Enter' && !this.resultMetrics) {
        event.preventDefault();
        this.finishPractice();
      }
    });
  }

  beginStroke(pointer) {
    if (this.resultMetrics || this.activePointerId !== null || !this.boardZone.getData('drawing-board')) return;
    if (pointer.x < BOARD.x || pointer.x > BOARD.x + BOARD.width
      || pointer.y < BOARD.y || pointer.y > BOARD.y + BOARD.height) return;
    const expectedIndex = this.tracedStrokes.length;
    if (expectedIndex >= this.template.strokes.length) return;
    const activeStart = this.templatePoint(this.template.strokes[expectedIndex].points[0]);
    const nearestDistance = pointDistance(pointer, activeStart);
    if (nearestDistance > TALISMAN_TRACE_RULES.startRadiusPx) {
      this.statusText.setText(`请从第 ${expectedIndex + 1} 笔的绿色实心点起笔，沿箭头拖向红色空心圈`);
      return;
    }
    const point = this.clampToBoard(pointer);
    this.activePointerId = pointer.id;
    this.currentStroke = {
      expectedIndex,
      startTargetIndex: expectedIndex,
      points: [{ ...point, time: performance.now() }],
    };
    this.refreshStatus();
  }

  extendStroke(pointer) {
    if (!this.currentStroke || pointer.id !== this.activePointerId || !pointer.isDown) return;
    const point = this.clampToBoard(pointer);
    const previous = this.currentStroke.points[this.currentStroke.points.length - 1];
    if (pointDistance(point, previous) < 1.5) return;
    const nextPoint = { ...point, time: performance.now() };
    this.strokeGraphics.lineStyle(9, COLORS.stroke, 0.95).lineBetween(previous.x, previous.y, nextPoint.x, nextPoint.y);
    this.currentStroke.points.push(nextPoint);
  }

  endStroke(pointer) {
    if (!this.currentStroke || pointer.id !== this.activePointerId) return;
    const trace = this.currentStroke;
    const pathLength = trace.points.slice(1).reduce((total, point, index) =>
      total + pointDistance(trace.points[index], point), 0);
    const isLongEnough = trace.points.length > 1
      && pathLength >= TALISMAN_TRACE_RULES.minimumStrokeLengthPx;
    if (isLongEnough) this.tracedStrokes.push(trace);
    this.currentStroke = null;
    this.activePointerId = null;
    if (isLongEnough) this.drawGuide();
    else this.redrawTracedStrokes();
    this.refreshStatus();
    if (!isLongEnough) {
      this.statusText.setText(`这笔太短，未计入；从第 ${this.tracedStrokes.length + 1} 笔旁的实心金点重新开始`);
    }
  }

  redrawTracedStrokes() {
    this.strokeGraphics.clear();
    this.tracedStrokes.forEach((trace) => {
      for (let index = 1; index < trace.points.length; index += 1) {
        const start = trace.points[index - 1];
        const end = trace.points[index];
        this.strokeGraphics.lineStyle(9, COLORS.stroke, 0.95)
          .lineBetween(start.x, start.y, end.x, end.y);
      }
    });
  }

  clampToBoard(pointer) {
    return {
      x: clamp(pointer.x, BOARD.x, BOARD.x + BOARD.width),
      y: clamp(pointer.y, BOARD.y, BOARD.y + BOARD.height),
    };
  }

  refreshStatus() {
    const expectedIndex = this.tracedStrokes.length;
    const count = this.template.strokes.length;
    if (expectedIndex >= count) {
      this.instructionText.setText('两笔已完成。可结束练习查看判分，或重画一次。');
    } else if (this.template.strokes[expectedIndex].closed) {
      this.instructionText.setText('第 1 笔：金色外圈沿箭头绕一周，回到绿色起点与红色终点重合处。');
    } else {
      this.instructionText.setText('第 2 笔：紫色 S 线从绿色起点出发，沿箭头向下画到红色终点。');
    }
    if (this.currentStroke) {
      this.statusText.setText(this.template.strokes[expectedIndex].closed
        ? `正在描第 ${expectedIndex + 1} 笔 · 沿箭头绕一周，回到重合的红色终点`
        : `正在描第 ${expectedIndex + 1} 笔 · 沿箭头画到红色终点圈后抬笔`);
    } else if (expectedIndex >= count) {
      this.statusText.setText(`${count} 笔已画完 · 可结束练习并查看判分`);
    } else {
      this.statusText.setText(this.template.strokes[expectedIndex].closed
        ? `第 ${expectedIndex + 1} / ${count} 笔 · 从绿色起点绕箭头一周，回到重合的红色终点`
        : `第 ${expectedIndex + 1} / ${count} 笔 · 从绿色起点沿箭头画到红色终点`);
    }
    this.progressText.setText(`已完成 ${Math.min(expectedIndex, count)} / ${count} 笔${this.resultMetrics ? ' · 记录已生成' : ''}`);
  }

  scorePractice() {
    const tolerance = TALISMAN_TRACE_RULES.targetTolerancePx;
    let adherenceTotal = 0;
    let adherenceCount = 0;
    let coveredTargets = 0;
    let targetCount = 0;
    let correctOrderCount = 0;
    let timingIntervals = 0;
    let pauseGaps = 0;

    this.tracedStrokes.forEach((trace) => {
      const target = this.template.strokes[trace.expectedIndex];
      const targetPoints = target.points.map((point) => this.templatePoint(point));
      if (trace.startTargetIndex === trace.expectedIndex) correctOrderCount += 1;
      trace.points.forEach((point) => {
        adherenceTotal += 1 - Math.min(1, distanceToPolyline(point, targetPoints) / tolerance);
        adherenceCount += 1;
      });
      for (let index = 1; index < trace.points.length; index += 1) {
        timingIntervals += 1;
        if (trace.points[index].time - trace.points[index - 1].time > TALISMAN_TRACE_RULES.pauseGapMs) pauseGaps += 1;
      }
    });

    this.template.strokes.forEach((stroke, strokeIndex) => {
      const targetPoints = stroke.points.map((point) => this.templatePoint(point));
      const targetSamples = samplePolyline(targetPoints);
      const trace = this.tracedStrokes.find((candidate) => candidate.expectedIndex === strokeIndex);
      targetCount += targetSamples.length;
      if (!trace) return;
      targetSamples.forEach((point) => {
        if (distanceToPolyline(point, trace.points) <= tolerance) coveredTargets += 1;
      });
    });

    const attempted = this.tracedStrokes.length;
    return Object.freeze({
      templateId: this.template.id,
      templateProvisional: Boolean(this.template.provisional),
      traceAdherence: roundedPercent(adherenceCount ? adherenceTotal / adherenceCount : 0),
      strokeCompletion: roundedPercent(targetCount ? coveredTargets / targetCount : 0),
      strokeOrder: roundedPercent(attempted ? correctOrderCount / attempted : 0),
      continuity: roundedPercent(timingIntervals ? 1 - pauseGaps / timingIntervals : 0),
      attemptedStrokeCount: attempted,
      totalStrokeCount: this.template.strokes.length,
      recordedAt: new Date().toISOString(),
    });
  }

  scoreDemoQuality(metrics) {
    const weights = TALISMAN_DEMO_SCORING.weights;
    const score = Math.round((
      metrics.traceAdherence * weights.traceAdherence
      + metrics.strokeCompletion * weights.strokeCompletion
      + metrics.strokeOrder * weights.strokeOrder
      + metrics.continuity * weights.continuity
    ) * 10) / 10;
    const grade = TALISMAN_DEMO_SCORING.grades.find((entry) => score >= entry.minimum);
    return { score, grade: grade?.label || '粗制' };
  }

  finishPractice() {
    if (this.resultMetrics || this.activePointerId !== null) return;
    if (this.tracedStrokes.length === 0) {
      this.statusText.setText('先完成至少一笔描画，再结束练习。');
      return;
    }
    const metrics = this.scorePractice();
    this.resultMetrics = {...metrics, ...this.scoreDemoQuality(metrics)};
    this.showResultPanel();
    this.refreshStatus();
  }

  showResultPanel() {
    this.resultLayer?.destroy(true);
    this.resultLayer = this.add.container(0, 0).setDepth(20);
    this.resultLayer.add(this.add.rectangle(W / 2, H / 2, W, H, 0x070b0f, 0.76));
    this.resultLayer.add(this.add.rectangle(W / 2, H / 2, 630, 400, 0x241a16, 1)
      .setStrokeStyle(2, 0x896747, 0.96));
    this.resultLayer.add(this.add.text(W / 2, 190, this.demoMode ? '试玩记录' : '笔迹记录', {
      fontFamily: FONT, fontSize: '25px', color: '#d7caa8', fontStyle: 'bold',
    }).setOrigin(0.5));
    const metrics = this.resultMetrics;
    const lines = [
      `轨迹贴合度　${metrics.traceAdherence}%`,
      `笔画完成度　${metrics.strokeCompletion}%`,
      `顺序符合度　${metrics.strokeOrder}%`,
      `连续性　　　${metrics.continuity}%`,
    ];
    lines.forEach((line, index) => {
      this.resultLayer.add(this.add.text(420, 247 + index * 36, line, {
        fontFamily: FONT, fontSize: '16px', color: '#e8e0cd',
      }));
    });
    if (this.demoMode) {
      const { score, grade } = this.scoreDemoQuality(metrics);
      this.resultLayer.add(this.add.text(W / 2, 385, `试玩综合分　${score} 分　·　${grade}`, {
        fontFamily: FONT, fontSize: '19px', color: '#e2b86f', fontStyle: 'bold',
      }).setOrigin(0.5));
      this.resultLayer.add(this.add.text(W / 2, 414, '权重：贴合 40% · 完成 40% · 顺序 15% · 连续 5%', {
        fontFamily: FONT, fontSize: '12px', color: '#b7a58e',
      }).setOrigin(0.5));
      this.resultLayer.add(this.add.text(W / 2, 438, '分档：90 上品 · 75 良品 · 60 普通 · 以下粗制（试玩暂定）', {
        fontFamily: FONT, fontSize: '12px', color: '#b7a58e',
      }).setOrigin(0.5));
      this.resultLayer.add(this.add.text(W / 2, 459, '临时阴阳鱼符样；此判分不影响灵札制作品质。', {
        fontFamily: FONT, fontSize: '12px', color: '#b7a58e',
      }).setOrigin(0.5));
    } else {
      this.resultLayer.add(this.add.text(W / 2, 405, `本张评分 ${metrics.score} 分 · ${metrics.grade} · 品质不影响交付`, {
        fontFamily: FONT, fontSize: '13px', color: '#e2b86f',
      }).setOrigin(0.5));
      this.resultLayer.add(this.add.text(W / 2, 434, '确认后消耗符纸、结晶各一份和 1/3 锭墨，夜间花 1 点制符。', {
        fontFamily: FONT, fontSize: '13px', color: '#b7a58e',
      }).setOrigin(0.5));
    }
    this.addResultButton(420, 490, 190, 52, this.demoMode ? '完成试玩' : '确认开工 · 一张', () => this.submitResult(), COLORS.mint);
    this.addResultButton(670, 490, 190, 52, '重画一次', () => this.restartPractice(), COLORS.amber);
  }

  addResultButton(x, y, width, height, label, onClick, accent) {
    const button = this.add.rectangle(x + width / 2, y + height / 2, width, height, 0x1a211e, 1)
      .setStrokeStyle(2, accent, 0.95);
    const text = this.add.text(x + width / 2, y + height / 2, label, {
      fontFamily: FONT, fontSize: '15px', color: '#e8e0cd', fontStyle: 'bold',
    }).setOrigin(0.5);
    const zone = this.add.zone(x, y, width, height).setOrigin(0).setInteractive({ useHandCursor: true });
    zone.on('pointerdown', onClick);
    zone.on('pointerover', () => { button.setFillStyle(0x30211c); text.setColor('#fff2d2'); });
    zone.on('pointerout', () => { button.setFillStyle(0x1a211e); text.setColor('#e8e0cd'); });
    this.resultLayer.add([button, text, zone]);
  }

  restartPractice() {
    this.resultLayer?.destroy(true);
    this.resultLayer = null;
    this.resultMetrics = null;
    this.tracedStrokes = [];
    this.strokeGraphics.clear();
    this.drawGuide();
    this.refreshStatus();
  }

  submitResult() {
    const callback = this.onComplete;
    const metrics = this.resultMetrics;
    this.scene.stop('talisman-drawing');
    this.scene.resume('shop');
    callback?.(metrics);
  }

  cancelPractice() {
    this.scene.stop('talisman-drawing');
    this.scene.resume('shop');
  }
}
