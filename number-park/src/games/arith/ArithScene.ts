import Phaser from 'phaser';
import {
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
import type { ThemeConfig, ThemeId } from '../../themes/types';
import { BigButton } from '../../ui/BigButton';
import { NumberCard } from '../../ui/NumberCard';
import {
  ItemGroup,
  computeAdditionPictureLayout,
  computeSubtractionPictureLayout,
} from '../shared/ItemGroup';
import { CountingDemo } from '../shared/CountingDemo';
import { TenFrame, computeTenFrameLayout } from '../shared/TenFrame';
import type { ArithQuestion } from '../types';
import { generateArithQuestion } from './generator';

export interface ArithSceneData {
  themeId?: ThemeId;
  forceLevel?: number;
  forceQuestion?: ArithQuestion;
}

const MAX_M3_LEVEL = 4;

/** 加减法玩法场景（M3 实现 L1~L4）：有图与十格框画面、符号介绍、悬停读数字、第 2 次答错示范。 */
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

  private theme!: ThemeConfig;
  private difficulty!: DifficultyEngine;
  private progress!: ProgressStore;
  private mascot!: Phaser.GameObjects.Image;
  private levelBadgeText?: Phaser.GameObjects.Text;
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
  private forceLevel?: number;
  private forceQuestion?: ArithQuestion;
  private questionTimers: Phaser.Time.TimerEvent[] = [];
  private advanceGuardTimer?: Phaser.Time.TimerEvent;

  constructor() {
    super(SCENE_KEYS.ARITH);
  }

  create(data?: ArithSceneData): void {
    const themes = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    this.difficulty = this.game.registry.get(REGISTRY_KEYS.DIFFICULTY) as DifficultyEngine;
    this.progress = this.game.registry.get(REGISTRY_KEYS.PROGRESS) as ProgressStore;
    this.theme = (data?.themeId && themes.getTheme(data.themeId)) || themes.getDefaultTheme();

    this.forceLevel = data?.forceLevel;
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

    // §6.3：上一页（奖励页表扬等）可能还有语音在播；进入新场景前先停掉并清空记录，
    // 避免它被本题的动作语音“打断”而污染本场景的无切断断言。
    const audio = AudioManager.get(this);
    audio.stopVoice();
    audio.clearInterruptedKeys();

    const { width, height } = this.scale;
    this.add.image(width / 2, height / 2, `${this.theme.id}-bg`).setDisplaySize(width, height);

    // §6.4：进入做题页面 500ms 内淡出背景音乐，做题全程不放
    AudioManager.get(this).fadeOutMenuBgm(this, MUSIC_CONFIG.menuBgmFadeOutMs);

    this.createTopBar(width);
    this.mascot = this.add
      .image(165, 880, `${this.theme.id}-mascot-idle`)
      .setDisplaySize(210, 210)
      .setDepth(20);

    this.questionLayer = this.add.container(0, 0).setDepth(10);

    this.events.once('shutdown', () => this.cleanupTimersAndAudio());
    this.events.once('destroy', () => this.cleanupTimersAndAudio());

    let leveledUp = false;
    if (this.forceQuestion) {
      this.level = Math.min(MAX_M3_LEVEL, Math.max(1, this.forceQuestion.level));
    } else if (this.forceLevel !== undefined) {
      this.level = Math.min(MAX_M3_LEVEL, Math.max(1, Math.floor(this.forceLevel)));
    } else {
      const round = this.difficulty.onRoundStart('arith');
      this.level = Math.min(MAX_M3_LEVEL, Math.max(1, round.level));
      leveledUp = round.leveledUp;
    }

    if (leveledUp) {
      Feedback.playLevelUp(this, this.theme, this.mascot);
      this.scheduleQuestionTimer(950, () => this.startCurrentQuestion());
    } else {
      // §M3.1：create() 执行期间场景状态是 CREATING，scene.isActive() 仍为 false，
      // 直接启动首题会被 presentQuestionSequence 的守卫拦下导致流程卡死。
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
        this.scene.start(SCENE_KEYS.THEME_SELECT);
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

    const barBg = this.add.graphics().setDepth(25);
    barBg.fillStyle(0xffffff, 0.92);
    barBg.fillRoundedRect(width / 2 - 260, 48, 520, 96, 48);
    barBg.lineStyle(5, 0x90caf9, 1);
    barBg.strokeRoundedRect(width / 2 - 260, 48, 520, 96, 48);

    const starStartX = width / 2 - 165;
    const starStep = 72;
    for (let i = 0; i < QUESTIONS_PER_ROUND; i++) {
      const star = this.add
        .star(starStartX + i * starStep, 96, 5, 13, 27, 0xe2e8f0)
        .setStrokeStyle(3, 0xcbd5e1)
        .setDepth(26);
      this.progressStars.push(star);
    }

    const lvlBg = this.add.graphics().setDepth(26);
    lvlBg.fillStyle(0xe0f2fe, 1);
    lvlBg.fillRoundedRect(width / 2 + 165, 68, 72, 56, 28);
    this.levelBadgeText = this.add
      .text(width / 2 + 201, 96, 'L1', {
        fontFamily: FONT_NUMBER,
        fontSize: '30px',
        fontStyle: 'bold',
        color: '#0369a1',
      })
      .setOrigin(0.5)
      .setDepth(27);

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
        if (this.demoState === 'running' || this.introState === 'running') return;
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

    const itemIds = this.theme.items.map((item) => item.id);
    const question =
      this.questionIndex === 0 && this.forceQuestion
        ? this.forceQuestion
        : generateArithQuestion(this.level, itemIds);

    this.currentQuestion = question;
    this.level = Math.min(MAX_M3_LEVEL, Math.max(1, question.level));
    this.wrongCount = 0;
    this.countedCount = 0;
    this.demoState = 'idle';
    this.introState = 'idle';
    this.activeIntroSymbol = null;
    this.answeredCurrent = false;
    this.readyForAnswer = false;
    this.mascot.setTexture(`${this.theme.id}-mascot-idle`);
    this.levelBadgeText?.setText(`L${this.level}`);
    this.updateProgressStarHighlight();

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
        this.showOptionCards();
        this.readyForAnswer = true;
        this.speakCurrentEquation();
      });
    };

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
    stage.fillStyle(0xffffff, 0.84);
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
    const audio = AudioManager.get(this);

    if (value === q.answer) {
      this.answeredCurrent = true;
      this.readyForAnswer = false;
      this.clearQuestionTimers();

      card.setState('selected');
      this.optionCards.forEach((c) => {
        if (c !== card && c.input) c.input.enabled = false;
      });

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

      const firstTry = this.wrongCount === 0;
      if (!this.forceQuestion) {
        this.difficulty.recordAnswer('arith', firstTry);
      }

      this.progressStars[this.questionIndex]
        ?.setFillStyle(0xffca28)
        .setStrokeStyle(3, 0xf59e0b)
        .setScale(1.18);

      // §1.2：<200ms 内出现音效、角色欢呼、星星与完整算式答案语音+表扬
      audio.playSfx('sfx.correct');
      this.mascot.setTexture(`${this.theme.id}-mascot-happy`);
      this.tweens.add({
        targets: this.mascot,
        y: this.mascot.y - 28,
        duration: 180,
        yoyo: true,
        repeat: 1,
        ease: 'Sine.easeOut',
        onComplete: () => {
          if (this.mascot.scene) this.mascot.setTexture(`${this.theme.id}-mascot-idle`);
        },
      });
      Feedback.spawnCelebrationStars(this, card.x, card.y - 120);

      const praiseList = this.theme.voice.praise;
      const praiseKey =
        praiseList.length > 0
          ? praiseList[Math.floor(Math.random() * praiseList.length)]
          : 'praise.common.1';

      const fallbackTimer = playSequenceWithFallback(
        this,
        audio,
        [this.getAnswerAudioKey(q), praiseKey],
        () => {
          this.scheduleQuestionTimer(350, () => this.advanceToNextQuestion());
        },
      );
      this.questionTimers.push(fallbackTimer);
      // 硬上限：无论语音回调是否到达，最多再等 9 秒一定进入下一题（避免极端情况下流程卡死）
      this.advanceGuardTimer?.remove(false);
      this.advanceGuardTimer = this.time.delayedCall(9000, () => {
        if (this.answeredCurrent && this.currentQuestion === q && this.scene.isActive()) {
          this.advanceToNextQuestion();
        }
      });
      return;
    }

    // 答错处理（§5.3：无惩罚、无红叉）
    this.wrongCount += 1;
    if (this.wrongCount === 1) {
      Feedback.playWrongFirst({
        scene: this,
        theme: this.theme,
        card,
        mascot: this.mascot,
      });
      return;
    }

    // 第 2 次答错：进入示范
    this.demoState = 'running';
    card.shake();
    card.setDisabled(true);
    this.mascot.setTexture(`${this.theme.id}-mascot-think`);
    audio.setHoverBlocked(true);

    const correctCard = this.optionCards.find((c) => c.value === q.answer);
    this.optionCards.forEach((c) => {
      if (c.input) c.input.enabled = false;
    });

    Feedback.playWrongSecond({
      scene: this,
      correctCard,
      runDemo: (done) =>
        this.runArithDemo(q, () => {
          if (!this.scene.isActive() || this.currentQuestion !== q) {
            audio.setHoverBlocked(false);
            return;
          }
          if (correctCard?.input) {
            correctCard.input.enabled = true;
          }
          this.demoState = 'done';
          audio.setHoverBlocked(false);
          done();
        }),
    });
  }

  private runArithDemo(q: ArithQuestion, done: () => void): void {
    const token = this.questionToken;
    const isCancelled = () => !this.scene.isActive() || token !== this.questionToken;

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
    if (this.questionIndex + 1 >= QUESTIONS_PER_ROUND) {
      this.scene.start(SCENE_KEYS.REWARD, {
        themeId: this.theme.id,
        gameId: 'arith',
        starsEarned: QUESTIONS_PER_ROUND,
      });
      return;
    }

    this.questionIndex += 1;
    if (this.forceLevel === undefined && !this.forceQuestion) {
      this.level = Math.min(MAX_M3_LEVEL, Math.max(1, this.difficulty.getLevel('arith')));
    } else if (this.forceQuestion) {
      this.forceQuestion = undefined;
    }
    this.startCurrentQuestion();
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

  private updateProgressStarHighlight(): void {
    this.progressStars.forEach((star, idx) => {
      if (idx < this.questionIndex) {
        star.setFillStyle(0xffca28).setStrokeStyle(3, 0xf59e0b).setScale(1);
      } else if (idx === this.questionIndex) {
        star.setFillStyle(0xfef08a).setStrokeStyle(4, 0xf59e0b).setScale(1.12);
      } else {
        star.setFillStyle(0xe2e8f0).setStrokeStyle(3, 0xcbd5e1).setScale(0.95);
      }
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
