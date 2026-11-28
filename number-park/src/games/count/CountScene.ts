import Phaser from 'phaser';
import {
  FONT_NUMBER,
  QUESTIONS_PER_ROUND,
  REGISTRY_KEYS,
  SCENE_KEYS,
} from '../../config';
import { AudioManager } from '../../core/AudioManager';
import type { DifficultyEngine } from '../../core/DifficultyEngine';
import { Feedback } from '../../core/Feedback';
import type { ThemeRegistry } from '../../core/ThemeRegistry';
import type { ThemeConfig, ThemeId } from '../../themes/types';
import { BigButton } from '../../ui/BigButton';
import { NumberCard } from '../../ui/NumberCard';
import type { CountQuestion } from '../types';
import { generateCountQuestion } from './generator';
import { computeCountLayout, type TenFrameMeta } from './layout';

export interface CountSceneData {
  themeId?: ThemeId;
  forceLevel?: number;
  forceQuestion?: CountQuestion;
}

export interface CountItemRef {
  container: Phaser.GameObjects.Container;
  sprite: Phaser.GameObjects.Image;
  badgeBg: Phaser.GameObjects.Arc;
  badgeText: Phaser.GameObjects.Text;
  ring: Phaser.GameObjects.Graphics;
  x: number;
  y: number;
  hitSize: number;
  counted: boolean;
  order: number;
}

/** 数一数玩法场景（L1~L4）：逐个点数、十格框感知、悬停读数字、第 2 次答错自动示范。 */
export class CountScene extends Phaser.Scene {
  public currentQuestion?: CountQuestion;
  public questionIndex = 0;
  public level = 1;
  public countedCount = 0;
  public wrongCount = 0;
  public demoState: 'idle' | 'running' | 'done' = 'idle';
  public items: CountItemRef[] = [];
  public optionCards: NumberCard[] = [];
  public homeButton?: BigButton;
  public speakerButton?: BigButton;

  private theme!: ThemeConfig;
  private difficulty!: DifficultyEngine;
  private mascot!: Phaser.GameObjects.Image;
  private levelBadgeText?: Phaser.GameObjects.Text;
  private progressStars: Phaser.GameObjects.Star[] = [];
  private questionLayer?: Phaser.GameObjects.Container;
  private answeredCurrent = false;
  private forceLevel?: number;
  private forceQuestion?: CountQuestion;
  private idleTimer?: Phaser.Time.TimerEvent;
  private questionTimers: Phaser.Time.TimerEvent[] = [];

  constructor() {
    super(SCENE_KEYS.COUNT);
  }

  create(data?: CountSceneData): void {
    const themes = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    this.difficulty = this.game.registry.get(REGISTRY_KEYS.DIFFICULTY) as DifficultyEngine;
    this.theme = (data?.themeId && themes.getTheme(data.themeId)) || themes.getDefaultTheme();

    this.forceLevel = data?.forceLevel;
    this.forceQuestion = data?.forceQuestion;
    this.questionIndex = 0;
    this.items = [];
    this.optionCards = [];
    this.progressStars = [];
    this.questionTimers = [];
    this.answeredCurrent = false;

    const { width, height } = this.scale;
    this.add.image(width / 2, height / 2, `${this.theme.id}-bg`).setDisplaySize(width, height);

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
      this.level = this.forceQuestion.level;
    } else if (this.forceLevel !== undefined) {
      this.level = Math.min(4, Math.max(1, Math.floor(this.forceLevel)));
    } else {
      const round = this.difficulty.onRoundStart('count');
      this.level = round.level;
      leveledUp = round.leveledUp;
    }

    if (leveledUp) {
      Feedback.playLevelUp(this, this.theme, this.mascot);
      this.scheduleQuestionTimer(950, () => this.startCurrentQuestion());
    } else {
      this.startCurrentQuestion();
    }
  }

  private createTopBar(width: number): void {
    // 左上角小房子返回按钮（≥ 140×140）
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

    // 顶部居中 5 颗进度星 + 家长可见级别徽章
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

    // 右上角喇叭按钮（重播题目语音）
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
      onClick: () => this.speakCurrentPrompt(),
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

    const itemIds = this.theme.items.map((item) => item.id);
    const question =
      this.questionIndex === 0 && this.forceQuestion
        ? this.forceQuestion
        : generateCountQuestion(this.level, itemIds);

    this.currentQuestion = question;
    this.level = question.level;
    this.countedCount = 0;
    this.wrongCount = 0;
    this.demoState = 'idle';
    this.answeredCurrent = false;
    this.mascot.setTexture(`${this.theme.id}-mascot-idle`);
    this.levelBadgeText?.setText(`L${question.level}`);
    this.updateProgressStarHighlight();

    const layoutRes = computeCountLayout(question.layout, question.total);
    this.renderStage(question, layoutRes.tenFrameMeta);
    this.renderItems(question, layoutRes.slots);
    this.renderOptionCards(question);

    this.speakCurrentPrompt();
    this.armIdleHint();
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

  private renderStage(question: CountQuestion, tenFrameMeta?: TenFrameMeta): void {
    if (!this.questionLayer) return;

    const stage = this.add.graphics();
    if (question.layout === 'tenFrame' && tenFrameMeta) {
      // L4 十格框外背板
      stage.fillStyle(0xffffff, 0.86);
      stage.fillRoundedRect(46, 204, 1828, 492, 40);
      stage.lineStyle(5, 0xbae6fd, 1);
      stage.strokeRoundedRect(46, 204, 1828, 492, 40);

      const { topRowY, bottomRowY, cellSize, colXs } = tenFrameMeta;
      const frameLeft = colXs[0] - cellSize / 2 - 16;
      const frameWidth = colXs[colXs.length - 1] - colXs[0] + cellSize + 32;
      const frameHeight = cellSize + 28;

      // 上排：整十框（暖金色）
      stage.fillStyle(0xfffbeb, 0.96);
      stage.fillRoundedRect(frameLeft, topRowY - frameHeight / 2, frameWidth, frameHeight, 26);
      stage.lineStyle(4, 0xf59e0b, 0.9);
      stage.strokeRoundedRect(frameLeft, topRowY - frameHeight / 2, frameWidth, frameHeight, 26);

      // 下排：余数框（浅蓝色）
      stage.fillStyle(0xf0f9ff, 0.96);
      stage.fillRoundedRect(frameLeft, bottomRowY - frameHeight / 2, frameWidth, frameHeight, 26);
      stage.lineStyle(4, 0x38bdf8, 0.9);
      stage.strokeRoundedRect(frameLeft, bottomRowY - frameHeight / 2, frameWidth, frameHeight, 26);

      const remainder = Math.max(0, question.total - 10);
      for (let c = 0; c < colXs.length; c++) {
        const cx = colXs[c];
        // 上排 10 格
        stage.fillStyle(0xffffff, 1);
        stage.fillRoundedRect(cx - cellSize / 2, topRowY - cellSize / 2, cellSize, cellSize, 22);
        stage.lineStyle(3, 0xfbbf24, 0.85);
        stage.strokeRoundedRect(cx - cellSize / 2, topRowY - cellSize / 2, cellSize, cellSize, 22);

        // 下排 10 格
        const filled = c < remainder;
        stage.fillStyle(0xffffff, filled ? 1 : 0.65);
        stage.fillRoundedRect(cx - cellSize / 2, bottomRowY - cellSize / 2, cellSize, cellSize, 22);
        stage.lineStyle(3, filled ? 0x38bdf8 : 0xcbd5e1, filled ? 0.9 : 0.8);
        stage.strokeRoundedRect(cx - cellSize / 2, bottomRowY - cellSize / 2, cellSize, cellSize, 22);
      }

      this.questionLayer.add(stage);

      // “10” 整十标识胶囊，辅助建立“10 + 几”心像
      const tenPill = this.add.graphics();
      tenPill.fillStyle(0xf59e0b, 1);
      tenPill.fillRoundedRect(88, 218, 92, 42, 21);
      const tenLabel = this.add
        .text(134, 239, '10', {
          fontFamily: FONT_NUMBER,
          fontSize: '30px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5);
      this.questionLayer.add([tenPill, tenLabel]);
      return;
    }

    // L1~L3 柔和舞台背板
    stage.fillStyle(0xffffff, 0.82);
    stage.fillRoundedRect(110, 206, 1700, 488, 44);
    stage.lineStyle(5, 0xbae6fd, 0.95);
    stage.strokeRoundedRect(110, 206, 1700, 488, 44);
    this.questionLayer.add(stage);
  }

  private renderItems(
    question: CountQuestion,
    slots: ReturnType<typeof computeCountLayout>['slots'],
  ): void {
    if (!this.questionLayer) return;

    const texKey = `${this.theme.id}-item-${question.itemId}`;
    this.items = slots.map((slot) => {
      const container = this.add.container(slot.x, slot.y);
      const ring = this.add.graphics();
      ring.lineStyle(5, 0x4ade80, 0.9);
      ring.fillStyle(0xecfdf5, 0.85);
      ring.fillCircle(0, 0, slot.spriteSize * 0.56);
      ring.strokeCircle(0, 0, slot.spriteSize * 0.56);
      ring.setVisible(false);

      const sprite = this.add.image(0, 4, texKey).setDisplaySize(slot.spriteSize, slot.spriteSize);
      const badgeOffsetY = -slot.spriteSize * 0.48;
      const badgeBg = this.add
        .circle(slot.spriteSize * 0.34, badgeOffsetY, 24, 0xff9f1c)
        .setStrokeStyle(4, 0xffffff)
        .setVisible(false);
      const badgeText = this.add
        .text(slot.spriteSize * 0.34, badgeOffsetY - 1, '', {
          fontFamily: FONT_NUMBER,
          fontSize: '28px',
          fontStyle: 'bold',
          color: '#ffffff',
        })
        .setOrigin(0.5)
        .setVisible(false);

      container.add([ring, sprite, badgeBg, badgeText]);
      container.setSize(slot.hitSize, slot.hitSize);
      container.setInteractive({ useHandCursor: true });

      const itemRef: CountItemRef = {
        container,
        sprite,
        badgeBg,
        badgeText,
        ring,
        x: slot.x,
        y: slot.y,
        hitSize: slot.hitSize,
        counted: false,
        order: 0,
      };

      container.on('pointerdown', () => this.handleItemClick(itemRef));
      this.questionLayer!.add(container);
      return itemRef;
    });
  }

  private renderOptionCards(question: CountQuestion): void {
    if (!this.questionLayer) return;

    const primary = Phaser.Display.Color.HexStringToColor(this.theme.palette.primary).color;
    const xs = [650, 960, 1270];
    this.optionCards = question.options.map((val, idx) => {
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

  private handleItemClick(item: CountItemRef): void {
    if (!this.currentQuestion || this.answeredCurrent || this.demoState === 'running') {
      return;
    }

    this.cancelIdleTimer();
    const audio = AudioManager.get(this);

    if (item.counted) {
      // 已数过的物件不再重复计数，轻轻晃一下提醒
      audio.playSfx('sfx.click');
      this.tweens.killTweensOf(item.container);
      item.container.x = item.x;
      this.tweens.add({
        targets: item.container,
        x: { from: item.x - 8, to: item.x + 8 },
        duration: 65,
        yoyo: true,
        repeat: 1,
        onComplete: () => {
          item.container.x = item.x;
        },
      });
      return;
    }

    item.counted = true;
    this.countedCount += 1;
    item.order = this.countedCount;

    item.ring.setVisible(true);
    item.badgeBg.setVisible(true);
    item.badgeText.setText(String(item.order)).setVisible(true);

    this.tweens.killTweensOf(item.container);
    item.container.setPosition(item.x, item.y);
    item.container.setScale(1);
    this.tweens.add({
      targets: item.container,
      y: item.y - 22,
      scale: 1.08,
      duration: 105,
      yoyo: true,
      ease: 'Back.easeOut',
      onComplete: () => {
        item.container.setPosition(item.x, item.y);
        item.container.setScale(1);
      },
    });

    const q = this.currentQuestion;
    if (this.countedCount >= q.total) {
      audio.speakNumber(item.order, () => this.announceTotalAndPrompt(q));
    } else {
      audio.speakNumber(item.order);
    }
  }

  private announceTotalAndPrompt(q: CountQuestion): void {
    if (
      !this.scene.isActive() ||
      this.answeredCurrent ||
      this.demoState === 'running' ||
      this.currentQuestion !== q
    ) {
      return;
    }

    const keys =
      q.layout === 'tenFrame'
        ? [`count.tenframe.${q.total}`, `total.${q.itemId}.${q.total}`, 'count.prompt.pick']
        : [`total.${q.itemId}.${q.total}`, 'count.prompt.pick'];

    AudioManager.get(this).playSequence(keys);

    // 轻弹下方 3 张数字卡引导选择
    this.optionCards.forEach((card, idx) => {
      this.scheduleQuestionTimer(idx * 70, () => {
        if (this.answeredCurrent || !card.scene) return;
        this.tweens.add({
          targets: card,
          scale: 1.07,
          duration: 160,
          yoyo: true,
          ease: 'Sine.easeOut',
        });
      });
    });
  }

  private handleOptionSelect(value: number, card: NumberCard): void {
    if (!this.currentQuestion || this.answeredCurrent || this.demoState === 'running') {
      return;
    }

    this.cancelIdleTimer();
    const q = this.currentQuestion;

    if (value === q.total) {
      this.answeredCurrent = true;
      this.clearQuestionTimers();

      card.setState('selected');
      this.optionCards.forEach((c) => {
        if (c !== card && c.input) {
          c.input.enabled = false;
        }
      });

      const firstTry = this.wrongCount === 0;
      if (!this.forceQuestion) {
        this.difficulty.recordAnswer('count', firstTry);
      }

      this.progressStars[this.questionIndex]
        ?.setFillStyle(0xffca28)
        .setStrokeStyle(3, 0xf59e0b)
        .setScale(1.18);

      Feedback.playCorrect({
        scene: this,
        theme: this.theme,
        mascot: this.mascot,
        burstX: card.x,
        burstY: card.y - 120,
        onComplete: () => {
          this.scheduleQuestionTimer(350, () => this.advanceToNextQuestion());
        },
      });
      return;
    }

    // 答错处理（§5.3：不惩罚、无红叉）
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

    const correctCard = this.optionCards.find((c) => c.value === q.total);
    this.optionCards.forEach((c) => {
      if (c.input) c.input.enabled = false;
    });

    Feedback.playWrongSecond({
      scene: this,
      correctCard,
      runDemo: (done) => this.runCountingDemo(q, correctCard, done),
    });
  }

  private runCountingDemo(
    q: CountQuestion,
    correctCard: NumberCard | undefined,
    done: () => void,
  ): void {
    if (!this.scene.isActive() || this.currentQuestion !== q) return;

    // 重置角标以便逐一清晰示范
    this.items.forEach((item) => {
      item.counted = false;
      item.order = 0;
      item.ring.setVisible(false);
      item.badgeBg.setVisible(false);
      item.badgeText.setVisible(false);
    });
    this.countedCount = 0;

    const audio = AudioManager.get(this);
    const stepDelay = 420;

    this.items.forEach((item, idx) => {
      this.scheduleQuestionTimer(idx * stepDelay, () => {
        if (!this.scene.isActive() || this.currentQuestion !== q) return;
        const order = idx + 1;
        item.counted = true;
        item.order = order;
        this.countedCount = order;
        item.ring.setVisible(true);
        item.badgeBg.setVisible(true);
        item.badgeText.setText(String(order)).setVisible(true);

        this.tweens.add({
          targets: item.container,
          y: item.y - 24,
          scale: 1.1,
          duration: 130,
          yoyo: true,
          ease: 'Back.easeOut',
          onComplete: () => {
            item.container.setPosition(item.x, item.y);
            item.container.setScale(1);
          },
        });
        audio.speakNumber(order);
      });
    });

    const finishAt = this.items.length * stepDelay + 450;
    this.scheduleQuestionTimer(finishAt, () => {
      if (!this.scene.isActive() || this.currentQuestion !== q) return;
      const totalKeys =
        q.layout === 'tenFrame'
          ? [`count.tenframe.${q.total}`, `total.${q.itemId}.${q.total}`]
          : [`total.${q.itemId}.${q.total}`];
      audio.playSequence(totalKeys);

      if (correctCard?.input) {
        correctCard.input.enabled = true;
      }
      this.demoState = 'done';
      done();
    });
  }

  private advanceToNextQuestion(): void {
    if (!this.scene.isActive()) return;
    if (this.questionIndex + 1 >= QUESTIONS_PER_ROUND) {
      this.scene.start(SCENE_KEYS.REWARD, {
        themeId: this.theme.id,
        gameId: 'count',
        starsEarned: QUESTIONS_PER_ROUND,
      });
      return;
    }

    this.questionIndex += 1;
    if (this.forceLevel === undefined && !this.forceQuestion) {
      this.level = this.difficulty.getLevel('count');
    } else if (this.forceQuestion) {
      this.forceQuestion = undefined;
    }
    this.startCurrentQuestion();
  }

  private speakCurrentPrompt(): void {
    if (!this.currentQuestion) return;
    AudioManager.get(this).playVoice(`q.count.${this.currentQuestion.itemId}`);
  }

  private armIdleHint(): void {
    this.cancelIdleTimer();
    this.idleTimer = this.scheduleQuestionTimer(5000, () => {
      if (!this.scene.isActive() || this.answeredCurrent || this.demoState === 'running') {
        return;
      }
      if (this.countedCount > 0) return;

      AudioManager.get(this).playVoice('count.prompt.idle');
      const first = this.items[0];
      if (first) {
        this.tweens.add({
          targets: first.container,
          scale: 1.18,
          duration: 240,
          yoyo: true,
          repeat: 2,
          ease: 'Sine.easeInOut',
        });
      }
    });
  }

  private cancelIdleTimer(): void {
    if (this.idleTimer) {
      this.idleTimer.remove(false);
      this.idleTimer = undefined;
    }
  }

  private scheduleQuestionTimer(delay: number, callback: () => void): Phaser.Time.TimerEvent {
    const timer = this.time.delayedCall(delay, callback);
    this.questionTimers.push(timer);
    return timer;
  }

  private clearQuestionTimers(): void {
    this.cancelIdleTimer();
    for (const timer of this.questionTimers) {
      timer.remove(false);
    }
    this.questionTimers = [];
  }

  private clearQuestionObjects(): void {
    this.clearQuestionTimers();
    this.questionLayer?.removeAll(true);
    this.items = [];
    this.optionCards = [];
  }

  private cleanupTimersAndAudio(): void {
    this.clearQuestionTimers();
    AudioManager.get(this).stopVoice();
  }
}
