import Phaser from 'phaser';
import {
  ADVANCE_GUARD_MS,
  FONT_NUMBER,
  FONT_UI,
  MUSIC_CONFIG,
  QUESTIONS_PER_ROUND,
  REGISTRY_KEYS,
  SCENE_KEYS,
} from '../../config';
import { AudioManager, playVoiceWithFallback, playSequenceWithFallback } from '../../core/AudioManager';
import type { DifficultyEngine } from '../../core/DifficultyEngine';
import { Feedback } from '../../core/Feedback';
import type { ProgressStore, SymbolKey } from '../../core/ProgressStore';
import type { ThemeRegistry } from '../../core/ThemeRegistry';
import { playCorrectCommon } from '../../effects/common';
import { createThemeEffects, type ThemeEffects } from '../../effects';
import type { RewardSceneData } from '../../scenes/RewardScene';
import type { ThemeConfig, ThemeId } from '../../themes/types';
import { BigButton } from '../../ui/BigButton';
import { NumberCard } from '../../ui/NumberCard';
import {
  ItemGroup,
  computeAdditionPictureLayout,
  computeSubtractionPictureLayout,
} from '../shared/ItemGroup';
import { CountingDemo } from '../shared/CountingDemo';
import { runEquationDemo } from '../shared/EquationDemo';
import { TenFrame, computeTenFrameLayout } from '../shared/TenFrame';
import type { ArithQuestion } from '../types';
import { startMascotIdle } from '../../core/MascotMotion';
import { arithSignature, generateArithRound } from './generator';

export interface ArithSceneData {
  themeId?: ThemeId;
  /** v2.4：要玩的关卡号（从地图进入时带上）；缺省时用已解锁的最高关。 */
  level?: number;
  forceQuestion?: ArithQuestion;
  /** §3：从地图进入时开头播放“第 N 关，开始！”。 */
  announceLevel?: boolean;
}

/** 顶部星位状态：空、当前题、金星（一次答对）、灰星（答错过）。 */
export type StarSlotState = 'empty' | 'current' | 'gold' | 'gray';

const STAR_STYLE: Record<StarSlotState, { fill: number; stroke: number; strokeWidth: number; scale: number }> = {
  empty: { fill: 0xf8fafc, stroke: 0xcbd5e1, strokeWidth: 3, scale: 0.95 },
  current: { fill: 0xfef9c3, stroke: 0xf59e0b, strokeWidth: 4, scale: 1.12 },
  gold: { fill: 0xffca28, stroke: 0xf59e0b, strokeWidth: 3, scale: 1 },
  gray: { fill: 0x9ca3af, stroke: 0x6b7280, strokeWidth: 3, scale: 1 },
};

/** 加减法玩法场景（L1~L7）：防猜题、第 1 次答错就讲解、金灰星、整关过关判定、主题庆祝特效。 */
export class ArithScene extends Phaser.Scene {
  public currentQuestion?: ArithQuestion;
  public questionIndex = 0;
  public level = 1;
  public wrongCount = 0;
  public countedCount = 0;
  public demoState: 'idle' | 'running' | 'done' = 'idle';
  public introState: 'idle' | 'running' | 'done' = 'idle';
  public activeIntroSymbol: SymbolKey | null = null;
  public readyForAnswer = false;
  public optionCards: NumberCard[] = [];
  public leftGroup?: ItemGroup;
  public rightGroup?: ItemGroup;
  public singleGroup?: ItemGroup;
  public tenFrame?: TenFrame;
  public tenFrameTopGroup?: ItemGroup;
  public tenFrameBottomGroup?: ItemGroup;
  public homeButton?: BigButton;
  public speakerButton?: BigButton;
  /** §4.1.2：只有算式（L5~L7）时，喇叭旁边的小灯泡按钮。 */
  public hintButton?: BigButton;
  /** 这题主动点过小灯泡（答对也记灰星，§5.2）。 */
  public hintUsed = false;
  /** 只有算式的讲解进行到第几步（测试和截图用）。 */
  public demoStep?: string;
  /** 本关 5 道题（一次生成）。 */
  public roundQuestions: ArithQuestion[] = [];
  /** 每题结果：true = 一次答对（金星），false = 答错过（灰星），null = 还没做。 */
  public results: (boolean | null)[] = [];
  public starStates: StarSlotState[] = [];
  public levelLabel?: Phaser.GameObjects.Text;
  public comboPlayed = false;

  private theme!: ThemeConfig;
  private difficulty!: DifficultyEngine;
  private progress!: ProgressStore;
  private effects!: ThemeEffects;
  private mascot!: Phaser.GameObjects.Image;
  private progressStars: Phaser.GameObjects.Star[] = [];
  private questionLayer?: Phaser.GameObjects.Container;
  private eqTexts?: {
    a: Phaser.GameObjects.Text;
    op: Phaser.GameObjects.Text;
    b: Phaser.GameObjects.Text;
    eq: Phaser.GameObjects.Text;
    ans: Phaser.GameObjects.Text;
  };
  private symbolRing?: Phaser.GameObjects.Graphics;
  private answeredCurrent = false;
  private questionToken = 0;
  private forceQuestion?: ArithQuestion;
  private questionTimers: Phaser.Time.TimerEvent[] = [];
  private equationDemoLayer?: Phaser.GameObjects.Container;
  private advanceGuardTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super(SCENE_KEYS.ARITH);
  }

  create(data?: ArithSceneData): void {
    const themes = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    this.difficulty = this.game.registry.get(REGISTRY_KEYS.DIFFICULTY) as DifficultyEngine;
    this.progress = this.game.registry.get(REGISTRY_KEYS.PROGRESS) as ProgressStore;
    this.theme = (data?.themeId && themes.getTheme(data.themeId)) || themes.getDefaultTheme();

    this.forceQuestion = data?.forceQuestion;
    this.questionIndex = 0;
    this.optionCards = [];
    this.progressStars = [];
    this.questionTimers = [];
    this.answeredCurrent = false;
    this.readyForAnswer = false;
    this.demoState = 'idle';
    this.introState = 'idle';
    this.activeIntroSymbol = null;
    this.questionToken = 0;
    this.comboPlayed = false;

    // §6.3：上一页（奖励页语音等）可能还有语音在播；进入新场景前先停掉并清空记录，
    // 避免它被本题的动作语音“打断”而污染本场景的无切断断言。
    const audio = AudioManager.get(this);
    audio.stopVoice();
    audio.clearInterruptedKeys();

    // §5.2：一关中途不改变关卡
    const maxLevel = this.difficulty.getMaxLevel('arith');
    const clampLevel = (n: number) => Math.min(maxLevel, Math.max(1, Math.floor(n)));
    if (this.forceQuestion) {
      this.level = clampLevel(this.forceQuestion.level);
    } else if (data?.level !== undefined) {
      this.level = clampLevel(data.level);
    } else {
      this.level = this.difficulty.getLevel('arith');
    }

    // §4.1.1：一关 5 道题一次生成（去重、和上一关重复 ≤ 2、错题再出）
    const itemIds = this.theme.items.map((item) => item.id);
    this.roundQuestions = generateArithRound(this.level, itemIds, Math.random, {
      signatures: this.progress.getLastRound('arith'),
      missed: this.progress.getMissedLastRound('arith'),
    });
    if (this.forceQuestion) this.roundQuestions[0] = this.forceQuestion;
    this.results = this.roundQuestions.map(() => null);
    this.starStates = this.roundQuestions.map(() => 'empty');

    const { width, height } = this.scale;
    this.add.image(width / 2, height / 2, `${this.theme.id}-bg`).setDisplaySize(width, height);

    // §6.4：进入做题页面 500ms 内淡出背景音乐，做题全程不放
    audio.fadeOutMenuBgm(this, MUSIC_CONFIG.menuBgmFadeOutMs);

    this.createTopBar(width);
    this.mascot = this.add
      .image(165, 880, `${this.theme.id}-mascot-idle`)
      .setDisplaySize(210, 210)
      .setDepth(20);
    startMascotIdle(this, this.theme, this.mascot);

    this.effects = createThemeEffects({
      theme: this.theme,
      mascot: this.mascot,
      getRoundItemIds: () => Array.from(new Set(this.roundQuestions.map((q) => q.itemId))),
    });

    this.questionLayer = this.add.container(0, 0).setDepth(10);

    this.events.once('shutdown', () => this.cleanupTimersAndAudio());
    this.events.once('destroy', () => this.cleanupTimersAndAudio());

    if (data?.announceLevel) {
      // §3：从地图进入时开头播放“第 N 关，开始！”，说完再出第一题
      const timer = playVoiceWithFallback(this, audio, `level.start.${this.level}`, () => {
        this.scheduleQuestionTimer(200, () => this.startCurrentQuestion());
      });
      this.questionTimers.push(timer);
    } else {
      // §M3.1：create() 执行期间场景状态是 CREATING，scene.isActive() 仍为 false，
      // 延迟到下一帧（场景进入 RUNNING 之后）再启动首题。
      this.scheduleQuestionTimer(1, () => this.startCurrentQuestion());
    }
  }

  private createTopBar(width: number): void {
    const homeBtn = new BigButton(this, {
      x: 125,
      y: 108,
      width: 150,
      height: 150,
      radius: 40,
      fillColor: 0xffffff,
      shadowColor: 0xcbd5e1,
      borderColor: 0x38bdf8,
      borderWidth: 6,
      onClick: () => {
        this.cleanupTimersAndAudio();
        this.scene.start(SCENE_KEYS.MAP, { themeId: this.theme.id, gameId: 'arith' });
      },
    });
    const house = this.add.graphics();
    house.fillStyle(0xff7043, 1);
    house.fillTriangle(0, -44, -44, -4, 44, -4);
    house.fillStyle(0xffe082, 1);
    house.fillRoundedRect(-30, -6, 60, 46, 8);
    house.fillStyle(0x8d6e63, 1);
    house.fillRoundedRect(-12, 12, 24, 28, 6);
    homeBtn.add(house);
    homeBtn.setDepth(30);
    this.homeButton = homeBtn;

    // 顶部：“第 N 关” + 5 个星位
    const cx = width / 2;
    const barBg = this.add.graphics().setDepth(25);
    barBg.fillStyle(0xffffff, 0.92);
    barBg.fillRoundedRect(cx - 350, 48, 700, 96, 48);
    barBg.lineStyle(5, 0x90caf9, 1);
    barBg.strokeRoundedRect(cx - 350, 48, 700, 96, 48);

    this.levelLabel = this.add
      .text(cx - 232, 96, `第 ${this.level} 关`, {
        fontFamily: FONT_UI,
        fontSize: '40px',
        fontStyle: 'bold',
        color: '#0369a1',
      })
      .setOrigin(0.5)
      .setDepth(27);

    const starStartX = cx - 100;
    const starStep = 74;
    for (let i = 0; i < QUESTIONS_PER_ROUND; i++) {
      const star = this.add.star(starStartX + i * starStep, 96, 5, 13, 27, 0xffffff).setDepth(26);
      this.progressStars.push(star);
    }
    this.refreshStars();

    const speakerBtn = new BigButton(this, {
      x: width - 125,
      y: 108,
      width: 150,
      height: 150,
      radius: 40,
      fillColor: 0xffffff,
      shadowColor: 0xcbd5e1,
      borderColor: 0xff9f1c,
      borderWidth: 6,
      onClick: () => {
        // 重听题目：数字卡出来以后才响应（出来之前题目本来就正在读），讲解期间不响应
        if (!this.readyForAnswer || this.demoState === 'running' || this.introState === 'running') return;
        this.speakCurrentEquation();
      },
    });
    const spk = this.add.graphics();
    spk.fillStyle(0xff9f1c, 1);
    spk.fillRoundedRect(-38, -16, 22, 32, 6);
    spk.fillTriangle(-18, -14, 14, -36, 14, 36);
    spk.fillTriangle(-18, 14, 14, -36, 14, 36);
    spk.lineStyle(6, 0xff9f1c, 1);
    spk.beginPath();
    spk.arc(16, 0, 18, -0.7, 0.7, false);
    spk.strokePath();
    spk.beginPath();
    spk.arc(16, 0, 31, -0.7, 0.7, false);
    spk.strokePath();
    speakerBtn.add(spk);
    speakerBtn.setDepth(30);
    this.speakerButton = speakerBtn;

    // §4.1.2：小灯泡（只在只有算式的题目里显示）
    const hintBtn = new BigButton(this, {
      x: width - 300,
      y: 108,
      width: 150,
      height: 150,
      radius: 40,
      fillColor: 0xffffff,
      shadowColor: 0xcbd5e1,
      borderColor: 0xfacc15,
      borderWidth: 6,
      onClick: () => this.handleHint(),
    });
    const bulb = this.add.graphics();
    bulb.fillStyle(0xfacc15, 1);
    bulb.fillCircle(0, -12, 34);
    bulb.fillRoundedRect(-18, 12, 36, 18, 6);
    bulb.fillStyle(0x94a3b8, 1);
    bulb.fillRoundedRect(-16, 30, 32, 10, 4);
    bulb.fillRoundedRect(-12, 42, 24, 8, 4);
    bulb.fillStyle(0xffffff, 0.85);
    bulb.fillCircle(-12, -24, 8);
    hintBtn.add(bulb);
    hintBtn.setDepth(30).setVisible(false);
    this.hintButton = hintBtn;
  }

  /** §4.1.4：孩子主动点小灯泡，只播放讲解，不让正确卡发光；这题记灰星。 */
  private handleHint(): void {
    const q = this.currentQuestion;
    if (
      !q ||
      q.visual !== 'equationOnly' ||
      !this.readyForAnswer ||
      this.answeredCurrent ||
      this.demoState === 'running' ||
      this.introState === 'running'
    ) {
      return;
    }
    const audio = AudioManager.get(this);
    audio.stopVoice();
    const prevState = this.demoState;
    this.hintUsed = true;
    this.demoState = 'running';
    const enabledBefore = this.optionCards.map((c) => c.input?.enabled ?? false);
    this.optionCards.forEach((c) => {
      if (c.input) c.input.enabled = false;
    });
    this.runArithDemo(q, () => {
      if (!this.scene.isActive() || this.currentQuestion !== q) return;
      this.optionCards.forEach((c, i) => {
        if (c.input) c.input.enabled = enabledBefore[i];
      });
      this.demoState = prevState;
    });
  }

  private startCurrentQuestion(): void {
    this.clearQuestionObjects();
    this.questionToken += 1;
    const token = this.questionToken;
    // 换题瞬间先撤销“可作答”，等新题的自动语音全部播完再置回 true
    this.readyForAnswer = false;
    this.answeredCurrent = false;
    // §6.3：每题开始时清零「被打断语音」记录，方便断言题目呈现期间没有自动语音被切断
    AudioManager.get(this).clearInterruptedKeys();

    const question = this.roundQuestions[this.questionIndex];
    this.currentQuestion = question;
    this.wrongCount = 0;
    this.countedCount = 0;
    this.hintUsed = false;
    this.demoStep = undefined;
    this.equationDemoLayer = undefined;
    this.hintButton?.setVisible(question.visual === 'equationOnly');
    this.demoState = 'idle';
    this.introState = 'idle';
    this.activeIntroSymbol = null;
    this.mascot.setTexture(`${this.theme.id}-mascot-idle`);
    this.starStates[this.questionIndex] = 'current';
    this.refreshStars();

    this.presentQuestionSequence(question, token);
  }

  private presentQuestionSequence(q: ArithQuestion, token: number): void {
    if (!this.questionLayer || !this.scene.isActive() || token !== this.questionToken) return;

    this.renderEquationBar(q);
    this.renderOptionCards(q);
    // 卡片先隐藏，等算式呈现完毕后再弹出
    for (const card of this.optionCards) {
      card.setVisible(false);
      if (card.input) card.input.enabled = false;
    }

    const audio = AudioManager.get(this);
    const texKey = `${this.theme.id}-item-${q.itemId}`;

    /** §6.3：动作语音与动画都结束后才继续（等动作语音说完，自动旁白不互相打断）。 */
    const runVisualStep = (voiceKey: string, runAnimation: (onAnimDone: () => void) => void) => {
      let voiceDone = false;
      let animDone = false;
      let invoked = false;
      const maybeFinish = () => {
        if (invoked) return;
        if (voiceDone && animDone) {
          invoked = true;
          this.scheduleQuestionTimer(180, afterVisualAction);
        }
      };
      const fallbackTimer = playVoiceWithFallback(this, audio, voiceKey, () => {
        voiceDone = true;
        maybeFinish();
      });
      this.questionTimers.push(fallbackTimer);
      runAnimation(() => {
        animDone = true;
        maybeFinish();
      });
    };

    const afterVisualAction = () => {
      if (!this.scene.isActive() || token !== this.questionToken) return;
      this.revealFullEquation(q);

      this.runSymbolIntroIfNeeded(q, token, () => {
        if (!this.scene.isActive() || token !== this.questionToken) return;
        // v2.2 防猜题（§4.1.3 第 4 步）：题目语音播完后数字卡才弹出来，弹出后才能点
        const timer = playVoiceWithFallback(this, audio, this.getEquationAudioKey(q), () => {
          if (!this.scene.isActive() || token !== this.questionToken) return;
          this.showOptionCards();
          this.readyForAnswer = true;
        });
        this.questionTimers.push(timer);
      });
    };

    if (q.visual === 'equationOnly') {
      // §4.1.3：L5~L7 只有算式，跳过物件和动作语音
      this.scheduleQuestionTimer(240, afterVisualAction);
      return;
    }

    if (q.visual === 'tenFrame') {
      const topCount = 10;
      const bottomCount = q.op === 'add' ? q.b : q.a - 10;
      const tfLayout = computeTenFrameLayout(topCount, bottomCount);
      this.tenFrame = new TenFrame(this, this.questionLayer, tfLayout.meta, q.op === 'add' ? 0 : bottomCount);

      const canInteract = () =>
        !this.answeredCurrent && this.demoState !== 'running' && this.readyForAnswer;
      const getNextOrder = () => {
        this.countedCount += 1;
        return this.countedCount;
      };

      this.tenFrameTopGroup = new ItemGroup(this, this.questionLayer, texKey, tfLayout.topSlots, {
        canInteract,
        getNextOrder,
      });
      this.tenFrameBottomGroup = new ItemGroup(
        this,
        this.questionLayer,
        texKey,
        tfLayout.bottomSlots,
        { canInteract, getNextOrder },
      );

      if (q.op === 'add') {
        for (const item of this.tenFrameBottomGroup.items) {
          item.container.setAlpha(0);
        }
        this.scheduleQuestionTimer(240, () => {
          if (!this.scene.isActive() || token !== this.questionToken) return;
          this.revealOperatorAndB();
          this.tenFrame?.redrawBottomHighlight(bottomCount);
          runVisualStep(`act.add.${q.itemId}`, (onAnimDone) => {
            this.tenFrameBottomGroup?.animateSlideIn(360, 420, onAnimDone);
          });
        });
      } else {
        this.scheduleQuestionTimer(240, () => {
          if (!this.scene.isActive() || token !== this.questionToken) return;
          this.revealOperatorAndB();
          const removeIndices = this.tenFrameBottomGroup!.items.map((_, idx) => idx);
          runVisualStep(`act.sub.${q.itemId}`, (onAnimDone) => {
            this.tenFrameBottomGroup?.animateRunAwayToGhost(removeIndices, 1980, onAnimDone);
          });
        });
      }
      return;
    }

    // L1~L3 有图模式
    const stage = this.add.graphics();
    stage.fillStyle(0xffffff, 0.92); // M6.1：太空背景改成彩色卡通地球后，物件框更实一点，数物件不分心
    stage.fillRoundedRect(50, 304, 1820, 434, 42);
    stage.lineStyle(5, 0xbae6fd, 0.95);
    stage.strokeRoundedRect(50, 304, 1820, 434, 42);
    this.questionLayer.add(stage);

    const canInteract = () =>
      !this.answeredCurrent && this.demoState !== 'running' && this.readyForAnswer;
    const getNextOrder = () => {
      this.countedCount += 1;
      return this.countedCount;
    };

    if (q.op === 'add') {
      const picLayout = computeAdditionPictureLayout(q.a, q.b);
      this.leftGroup = new ItemGroup(this, this.questionLayer, texKey, picLayout.leftSlots, {
        canInteract,
        getNextOrder,
      });

      const midPlus = this.add
        .text(picLayout.plusPos.x, picLayout.plusPos.y, '+', {
          fontFamily: FONT_UI,
          fontSize: '124px',
          fontStyle: 'bold',
          color: '#fb923c',
        })
        .setOrigin(0.5)
        .setScale(0.2)
        .setAlpha(0);
      this.questionLayer.add(midPlus);

      this.rightGroup = new ItemGroup(this, this.questionLayer, texKey, picLayout.rightSlots, {
        canInteract,
        getNextOrder,
      });
      for (const item of this.rightGroup.items) {
        item.container.setAlpha(0);
      }

      this.scheduleQuestionTimer(240, () => {
        if (!this.scene.isActive() || token !== this.questionToken) return;
        this.revealOperatorAndB();
        this.tweens.add({
          targets: midPlus,
          scale: 1,
          alpha: 1,
          duration: 260,
          ease: 'Back.easeOut',
        });
        runVisualStep(`act.add.${q.itemId}`, (onAnimDone) => {
          this.rightGroup?.animateSlideIn(440, 420, onAnimDone);
        });
      });
    } else {
      const subLayout = computeSubtractionPictureLayout(q.a);
      this.singleGroup = new ItemGroup(this, this.questionLayer, texKey, subLayout.slots, {
        canInteract,
        getNextOrder,
      });

      this.scheduleQuestionTimer(240, () => {
        if (!this.scene.isActive() || token !== this.questionToken) return;
        this.revealOperatorAndB();
        const removeIndices: number[] = [];
        for (let i = q.a - q.b; i < q.a; i++) {
          removeIndices.push(i);
        }
        runVisualStep(`act.sub.${q.itemId}`, (onAnimDone) => {
          this.singleGroup?.animateRunAwayToGhost(removeIndices, 1980, onAnimDone);
        });
      });
    }
  }

  private renderEquationBar(q: ArithQuestion): void {
    if (!this.questionLayer) return;

    const cx = this.scale.width / 2;
    const cy = 222;
    const pill = this.add.graphics();
    pill.fillStyle(0xffffff, 0.94);
    pill.fillRoundedRect(cx - 380, cy - 72, 760, 144, 40);
    pill.lineStyle(6, 0x90caf9, 1);
    pill.strokeRoundedRect(cx - 380, cy - 72, 760, 144, 40);
    this.questionLayer.add(pill);

    const offsets = [-235, -120, 0, 120, 235];
    const opChar = q.op === 'add' ? '+' : '−';
    const opColor = q.op === 'add' ? '#ea580c' : '#2563eb';

    const makeNumText = (offsetX: number, txt: string, color = '#1e293b') =>
      this.add
        .text(cx + offsetX, cy - 2, txt, {
          fontFamily: FONT_NUMBER,
          fontSize: '124px',
          fontStyle: 'bold',
          color,
        })
        .setOrigin(0.5);

    const makeSymText = (offsetX: number, txt: string, color: string) =>
      this.add
        .text(cx + offsetX, cy - 4, txt, {
          fontFamily: FONT_UI,
          fontSize: '120px',
          fontStyle: 'bold',
          color,
        })
        .setOrigin(0.5);

    const aText = makeNumText(offsets[0], String(q.a));
    const opText = makeSymText(offsets[1], opChar, opColor).setAlpha(0);
    const bText = makeNumText(offsets[2], String(q.b)).setAlpha(0);
    const eqText = makeSymText(offsets[3], '=', '#64748b').setAlpha(0);
    const ansText = makeNumText(offsets[4], '?', '#f59e0b').setAlpha(0);

    this.symbolRing = this.add.graphics().setVisible(false);
    this.questionLayer.add([this.symbolRing, aText, opText, bText, eqText, ansText]);
    this.eqTexts = { a: aText, op: opText, b: bText, eq: eqText, ans: ansText };
  }

  private revealOperatorAndB(): void {
    if (!this.eqTexts) return;
    this.eqTexts.op.setAlpha(1);
    this.eqTexts.b.setAlpha(1);
  }

  private revealFullEquation(q: ArithQuestion): void {
    if (!this.eqTexts) return;
    this.eqTexts.op.setAlpha(1);
    this.eqTexts.b.setAlpha(1);
    this.eqTexts.eq.setAlpha(1);
    this.eqTexts.ans.setAlpha(1).setText('?').setColor('#f59e0b');
    void q;
  }

  /** §4.1.3 认识符号：+、−、= 前 3 次出现时闪烁放大并播介绍语音。 */
  private runSymbolIntroIfNeeded(
    q: ArithQuestion,
    token: number,
    onDone: () => void,
  ): void {
    const opSymbol: SymbolKey = q.op === 'add' ? 'plus' : 'minus';
    const steps: Array<{ symbol: SymbolKey; audioKey: string; target?: Phaser.GameObjects.Text }> = [];

    if (this.progress.shouldIntroSymbol(opSymbol)) {
      steps.push({
        symbol: opSymbol,
        audioKey: opSymbol === 'plus' ? 'sym.plus' : 'sym.minus',
        target: this.eqTexts?.op,
      });
    }
    if (this.progress.shouldIntroSymbol('equal')) {
      steps.push({
        symbol: 'equal',
        audioKey: 'sym.equal',
        target: this.eqTexts?.eq,
      });
    }

    if (steps.length === 0) {
      this.introState = 'done';
      onDone();
      return;
    }

    this.introState = 'running';
    const audio = AudioManager.get(this);
    audio.setHoverBlocked(true);

    const runStep = (idx: number) => {
      if (!this.scene.isActive() || token !== this.questionToken) {
        audio.setHoverBlocked(false);
        return;
      }
      if (idx >= steps.length) {
        this.symbolRing?.setVisible(false);
        this.activeIntroSymbol = null;
        this.introState = 'done';
        audio.setHoverBlocked(false);
        onDone();
        return;
      }

      const step = steps[idx];
      this.activeIntroSymbol = step.symbol;
      this.progress.incrementSymbolIntroCount(step.symbol);

      if (step.target && this.symbolRing) {
        this.symbolRing.clear();
        this.symbolRing.lineStyle(8, 0xfbbf24, 1);
        this.symbolRing.fillStyle(0xfef3c7, 0.9);
        this.symbolRing.fillCircle(step.target.x, step.target.y, 58);
        this.symbolRing.strokeCircle(step.target.x, step.target.y, 58);
        this.symbolRing.setVisible(true);

        this.tweens.add({
          targets: step.target,
          scale: 1.32,
          duration: 220,
          yoyo: true,
          repeat: 1,
          ease: 'Sine.easeInOut',
          onComplete: () => {
            if (step.target?.scene) step.target.setScale(1);
          },
        });
      }

      const fallbackTimer = playVoiceWithFallback(this, audio, step.audioKey, () => {
        if (!this.scene.isActive() || token !== this.questionToken) {
          audio.setHoverBlocked(false);
          return;
        }
        this.scheduleQuestionTimer(160, () => runStep(idx + 1));
      });
      this.questionTimers.push(fallbackTimer);
    };

    runStep(0);
  }

  private renderOptionCards(q: ArithQuestion): void {
    if (!this.questionLayer) return;

    const primary = Phaser.Display.Color.HexStringToColor(this.theme.palette.primary).color;
    const xs = [650, 960, 1270];
    this.optionCards = q.options.map((val, idx) => {
      const card = new NumberCard(this, {
        x: xs[idx],
        y: 890,
        value: val,
        width: 220,
        height: 210,
        accentColor: primary,
        onSelect: (selectedValue, targetCard) => this.handleOptionSelect(selectedValue, targetCard),
      });
      this.questionLayer!.add(card);
      return card;
    });
  }

  private showOptionCards(): void {
    this.optionCards.forEach((card, idx) => {
      card.setVisible(true);
      card.setScale(0.3);
      if (card.input) card.input.enabled = true;
      this.tweens.add({
        targets: card,
        scale: 1,
        delay: idx * 55,
        duration: 200,
        ease: 'Back.easeOut',
      });
    });
  }


  private handleOptionSelect(value: number, card: NumberCard): void {
    if (
      !this.currentQuestion ||
      this.answeredCurrent ||
      this.demoState === 'running' ||
      !this.readyForAnswer
    ) {
      return;
    }

    const q = this.currentQuestion;
    if (value === q.answer) {
      this.handleCorrect(q, card);
      return;
    }

    // 答错处理（§5.3：友好地说出答错了，无惩罚、无红叉）
    this.wrongCount += 1;
    const correctCard = this.optionCards.find((c) => c.value === q.answer);

    if (this.demoState === 'done') {
      // 讲解后再点错：不再重复讲解
      Feedback.playWrongAgain({ scene: this, card, correctCard });
      return;
    }

    // 第 1 次答错：所有数字卡暂时不能点，先说“答错了”再说“我们一起来看看”，然后立即讲解
    const audio = AudioManager.get(this);
    this.demoState = 'running';
    this.optionCards.forEach((c) => {
      if (c.input) c.input.enabled = false;
    });
    audio.setHoverBlocked(true);

    const timer = Feedback.playWrongFirst({
      scene: this,
      theme: this.theme,
      card,
      mascot: this.mascot,
      onVoiceDone: () => {
        if (!this.scene.isActive() || this.currentQuestion !== q) return;
        this.runArithDemo(q, () => {
          if (!this.scene.isActive() || this.currentQuestion !== q) {
            audio.setHoverBlocked(false);
            return;
          }
          // 讲解结束：点错的卡变淡，正确卡发光，其余卡恢复可点
          this.optionCards.forEach((c) => {
            if (c === card) c.setDisabled(true);
            else if (c === correctCard) c.setGlow(true);
            else c.setDisabled(false);
          });
          this.demoState = 'done';
          audio.setHoverBlocked(false);
        });
      },
    });
    this.questionTimers.push(timer);
  }

  private handleCorrect(q: ArithQuestion, card: NumberCard): void {
    const audio = AudioManager.get(this);
    const idx = this.questionIndex;
    this.answeredCurrent = true;
    this.readyForAnswer = false;
    this.clearQuestionTimers();
    this.optionCards.forEach((c) => {
      if (c !== card && c.input) c.input.enabled = false;
    });

    const firstTry = this.wrongCount === 0 && !this.hintUsed;
    this.results[idx] = firstTry;
    if (!this.forceQuestion || q !== this.forceQuestion) {
      this.difficulty.recordAnswer('arith', this.level, firstTry);
    }

    // “?”变成绿色答案
    if (this.eqTexts) {
      this.eqTexts.ans.setText(String(q.answer)).setColor('#16a34a');
      this.tweens.add({
        targets: this.eqTexts.ans,
        scale: 1.24,
        duration: 150,
        yoyo: true,
        ease: 'Back.easeOut',
      });
    }

    let voiceDone = false;
    let effectsDone = false;
    let advanced = false;
    const maybeAdvance = () => {
      if (advanced || !voiceDone || !effectsDone) return;
      advanced = true;
      this.scheduleQuestionTimer(350, () => this.advanceToNextQuestion());
    };

    let voiceKeys: string[];
    if (firstTry) {
      // §1.2 / §8.5：200ms 内音效、主角欢呼、共同部分 + 主题答对特效；特效和答案语音同时开始
      audio.playSfx('sfx.correct');
      const star = this.progressStars[idx];
      const effectPromises: Promise<void>[] = [
        playCorrectCommon({
          scene: this,
          theme: this.theme,
          card,
          mascot: this.mascot,
          starTarget: { x: star.x, y: star.y },
          onStarLanded: () => {
            this.starStates[idx] = 'gold';
            this.refreshStars();
          },
        }),
        this.effects.correct(this, card.x, card.y),
      ];

      // §8.5.1：本关前 3 题都一次答对时，在第 3 题触发一次连对特效（第 5 题交给奖励页的 perfect）
      const isCombo = idx === 2 && !this.comboPlayed && this.results.slice(0, 3).every((r) => r === true);
      if (isCombo) {
        this.comboPlayed = true;
        effectPromises.push(
          new Promise<void>((resolve) => {
            this.time.delayedCall(500, () => {
              if (!this.scene.isActive()) return resolve();
              this.effects.combo(this).then(resolve);
            });
          }),
        );
      }
      void Promise.all(effectPromises).then(() => {
        effectsDone = true;
        maybeAdvance();
      });
      voiceKeys = [this.getAnswerAudioKey(q), isCombo ? 'fx.combo' : this.pickPraiseKey()];
    } else {
      // §5.3：讲解后点对，答案变绿、主角点头、“对啦！”，不放答对特效；这题在结束时变灰星
      card.setState('selected');
      Feedback.nod(this, this.theme, this.mascot);
      this.starStates[idx] = 'gray';
      this.refreshStars();
      effectsDone = true;
      voiceKeys = ['fb.ok', this.getAnswerAudioKey(q)];
    }

    const timer = playSequenceWithFallback(this, audio, voiceKeys, () => {
      voiceDone = true;
      maybeAdvance();
    });
    this.questionTimers.push(timer);

    // §6.3 推进兜底：无论语音回调和特效是否到达，最多 9 秒一定进入下一题；触发时输出状态并计数
    this.advanceGuardTimer?.remove(false);
    this.advanceGuardTimer = this.time.delayedCall(ADVANCE_GUARD_MS, () => {
      if (this.answeredCurrent && this.currentQuestion === q && this.scene.isActive()) {
        audio.advanceGuardFiredCount += 1;
        console.warn('[ArithScene] advance guard fired', {
          questionIndex: this.questionIndex,
          answeredCurrent: this.answeredCurrent,
          questionTimers: this.questionTimers.length,
          currentVoiceKey: audio.getCurrentVoiceKey(),
          voiceDone,
          effectsDone,
          advanceGuardFiredCount: audio.advanceGuardFiredCount,
        });
        this.advanceToNextQuestion();
      }
    });
  }

  private pickPraiseKey(): string {
    const praiseList = this.theme.voice.praise;
    return praiseList.length > 0
      ? praiseList[Math.floor(Math.random() * praiseList.length)]
      : 'praise.common.1';
  }

  private runArithDemo(q: ArithQuestion, done: () => void): void {
    const token = this.questionToken;
    const isCancelled = () => !this.scene.isActive() || token !== this.questionToken;

    if (q.visual === 'equationOnly' && this.questionLayer) {
      // §4.1.4：只有算式的题临时搭十格框讲解；再讲一次前先清掉上一次的
      this.equationDemoLayer?.destroy(true);
      this.equationDemoLayer = runEquationDemo({
        scene: this,
        parentLayer: this.questionLayer,
        textureKey: `${this.theme.id}-item-${q.itemId}`,
        q,
        isCancelled,
        onDone: done,
        onStep: (step) => {
          this.demoStep = step;
        },
      });
      return;
    }

    if (q.hint === 'countOn' && this.leftGroup && this.rightGroup && this.questionLayer) {
      CountingDemo.runCountOn({
        scene: this,
        parentLayer: this.questionLayer,
        firstGroup: this.leftGroup,
        secondGroup: this.rightGroup,
        a: q.a,
        isCancelled,
        onDone: done,
      });
      return;
    }

    if (q.hint === 'countLeft' && this.singleGroup) {
      CountingDemo.runCountLeft({
        scene: this,
        group: this.singleGroup,
        isCancelled,
        onDone: done,
      });
      return;
    }

    if (q.hint === 'tenFrame' && this.tenFrame && this.tenFrameBottomGroup) {
      CountingDemo.runTenFrame({
        scene: this,
        tenFrame: this.tenFrame,
        bottomGroup: this.tenFrameBottomGroup,
        op: q.op,
        a: q.a,
        b: q.b,
        answer: q.answer,
        isCancelled,
        onDone: done,
      });
      return;
    }

    done();
  }


  private advanceToNextQuestion(): void {
    if (!this.scene.isActive()) return;
    this.advanceGuardTimer?.remove(false);
    this.advanceGuardTimer = undefined;
    if (this.questionIndex + 1 >= this.roundQuestions.length) {
      this.finishRound();
      return;
    }
    this.questionIndex += 1;
    this.startCurrentQuestion();
  }

  /** 一关结束：记下本关题目（去重、错题再出用），按 §5.2 判断过关与解锁，进入奖励页。 */
  private finishRound(): void {
    const firstTryCount = this.results.filter((r) => r === true).length;
    this.progress.setRoundRecord(
      'arith',
      this.roundQuestions.map(arithSignature),
      this.roundQuestions.filter((_, i) => this.results[i] === false).map(arithSignature),
    );
    const round = this.difficulty.onRoundEnd('arith', this.level, firstTryCount);
    const data: RewardSceneData = {
      themeId: this.theme.id,
      gameId: 'arith',
      results: this.results.map((r) => r === true),
      level: round.level,
      newlyCleared: round.newlyCleared,
      unlockedNext: round.unlockedNext,
    };
    this.scene.start(SCENE_KEYS.REWARD, data);
  }

  private getEquationAudioKey(q: ArithQuestion): string {
    return `eq.${q.op}.${q.a}.${q.b}`;
  }

  private getAnswerAudioKey(q: ArithQuestion): string {
    return `ans.${q.op}.${q.a}.${q.b}`;
  }


  private speakCurrentEquation(): void {
    if (!this.currentQuestion) return;
    AudioManager.get(this).playVoice(this.getEquationAudioKey(this.currentQuestion));
  }

  /** 按 starStates 画顶部星位。金星、灰星都不闪不晃。 */
  private refreshStars(): void {
    this.progressStars.forEach((star, idx) => {
      const style = STAR_STYLE[this.starStates[idx] ?? 'empty'];
      star.setFillStyle(style.fill).setStrokeStyle(style.strokeWidth, style.stroke).setScale(style.scale);
    });
  }

  private scheduleQuestionTimer(delay: number, callback: () => void): Phaser.Time.TimerEvent {
    const timer = this.time.delayedCall(delay, callback);
    this.questionTimers.push(timer);
    return timer;
  }

  private clearQuestionTimers(): void {
    for (const timer of this.questionTimers) {
      timer.remove(false);
    }
    this.questionTimers = [];
    this.advanceGuardTimer?.remove(false);
    this.advanceGuardTimer = undefined;
  }

  private clearQuestionObjects(): void {
    this.clearQuestionTimers();
    this.questionLayer?.removeAll(true);
    this.optionCards = [];
    this.leftGroup = undefined;
    this.rightGroup = undefined;
    this.singleGroup = undefined;
    this.tenFrame = undefined;
    this.tenFrameTopGroup = undefined;
    this.tenFrameBottomGroup = undefined;
    this.eqTexts = undefined;
    this.symbolRing = undefined;
  }

  private cleanupTimersAndAudio(): void {
    this.questionToken += 1;
    this.clearQuestionTimers();
    AudioManager.get(this).stopVoice();
  }
}
