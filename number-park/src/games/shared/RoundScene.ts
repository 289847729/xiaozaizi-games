import Phaser from 'phaser';
import {
  ADVANCE_GUARD_MS,
  FONT_UI,
  MUSIC_CONFIG,
  QUESTIONS_PER_ROUND,
  REGISTRY_KEYS,
  SCENE_KEYS,
} from '../../config';
import { AudioManager, playSequenceWithFallback } from '../../core/AudioManager';
import type { DifficultyEngine } from '../../core/DifficultyEngine';
import { Feedback } from '../../core/Feedback';
import type { ProgressStore } from '../../core/ProgressStore';
import type { ThemeRegistry } from '../../core/ThemeRegistry';
import { playCorrectCommon } from '../../effects/common';
import { createThemeEffects, type ThemeEffects } from '../../effects';
import type { RewardSceneData } from '../../scenes/RewardScene';
import type { ThemeConfig, ThemeId } from '../../themes/types';
import { BigButton } from '../../ui/BigButton';
import type { NumberCard } from '../../ui/NumberCard';
import { startMascotIdle } from '../../core/MascotMotion';
import type { GameId } from '../types';

export interface RoundSceneData<Q> {
  themeId?: ThemeId;
  /** 要玩的关卡号（从地图进入时带上）；缺省时用已解锁的最高关。 */
  level?: number;
  /** §3：从地图进入时开头播放“第 N 关，开始！”。 */
  announceLevel?: boolean;
  /** 测试用：把本关第 1 题换成指定的题。 */
  forceQuestion?: Q;
}

/** 顶部星位状态：空、当前题、金星（一次答对）、灰星（答错过）。 */
export type StarSlotState = 'empty' | 'current' | 'gold' | 'gray';

const STAR_STYLE: Record<StarSlotState, { fill: number; stroke: number; strokeWidth: number; scale: number }> = {
  empty: { fill: 0xf8fafc, stroke: 0xcbd5e1, strokeWidth: 3, scale: 0.95 },
  current: { fill: 0xfef9c3, stroke: 0xf59e0b, strokeWidth: 4, scale: 1.12 },
  gold: { fill: 0xffca28, stroke: 0xf59e0b, strokeWidth: 3, scale: 1 },
  gray: { fill: 0x9ca3af, stroke: 0x6b7280, strokeWidth: 3, scale: 1 },
};

/**
 * 比一比、数字接龙共用的做题场景（加减法另有 ArithScene）。
 * 负责：顶部栏（小房子、第 N 关、5 个星位、喇叭）、一关 5 题、防猜题（题目语音播完才能点）、
 * 答对特效与语音、§5.3 答错处理（第 1 次答错讲解，讲完正确卡发光）、过关判定和奖励页。
 * 子类只管出题、画题目、讲解动画和语音 key。
 */
export abstract class RoundScene<Q> extends Phaser.Scene {
  public currentQuestion?: Q;
  public questionIndex = 0;
  public level = 1;
  public wrongCount = 0;
  public demoState: 'idle' | 'running' | 'done' = 'idle';
  public readyForAnswer = false;
  public optionCards: NumberCard[] = [];
  public roundQuestions: Q[] = [];
  public results: (boolean | null)[] = [];
  public starStates: StarSlotState[] = [];
  public levelLabel?: Phaser.GameObjects.Text;
  public homeButton?: BigButton;
  public speakerButton?: BigButton;
  public comboPlayed = false;

  protected abstract readonly gameId: GameId;
  protected theme!: ThemeConfig;
  protected difficulty!: DifficultyEngine;
  protected progress!: ProgressStore;
  protected effects!: ThemeEffects;
  protected mascot!: Phaser.GameObjects.Image;
  protected questionLayer!: Phaser.GameObjects.Container;
  protected questionToken = 0;
  protected answeredCurrent = false;
  protected questionTimers: Phaser.Time.TimerEvent[] = [];
  private advanceGuardTimer?: Phaser.Time.TimerEvent;
  private progressStars: Phaser.GameObjects.Star[] = [];

  /** 一次生成一关的题目。 */
  protected abstract generateRound(level: number): Q[];
  /** 题目签名（去重用）。 */
  protected abstract signature(q: Q): string;
  /** 正确答案（与数字卡的 value 比较）。 */
  protected abstract answerOf(q: Q): number;
  /** 题目语音（自动播放和喇叭重听）。 */
  protected abstract questionVoiceKeys(q: Q): string[];
  /** 答对后读的语音（表扬之前）。 */
  protected abstract answerVoiceKeys(q: Q): string[];
  /** 画出题目和数字卡（放进 questionLayer，数字卡放进 optionCards）。 */
  protected abstract renderQuestion(q: Q): void;
  /** 第 1 次答错时的讲解动画，讲完调用 done。 */
  protected abstract runDemo(q: Q, isCancelled: () => boolean, done: () => void): void;
  /** 题目语音播完、可以作答时调用（比如让数字卡弹出来）。 */
  protected abstract revealOptions(q: Q): void;
  /** 答对后的额外动画（如数字接龙的主角跳过荷叶），结束后才读答对语音。 */
  protected playCorrectExtra(_q: Q, _card: NumberCard): Promise<void> {
    return Promise.resolve();
  }
  /** 主角位置。 */
  protected mascotPosition(): { x: number; y: number } {
    return { x: 165, y: 880 };
  }

  create(data?: RoundSceneData<Q>): void {
    const themes = this.game.registry.get(REGISTRY_KEYS.THEMES) as ThemeRegistry;
    this.difficulty = this.game.registry.get(REGISTRY_KEYS.DIFFICULTY) as DifficultyEngine;
    this.progress = this.game.registry.get(REGISTRY_KEYS.PROGRESS) as ProgressStore;
    this.theme = (data?.themeId && themes.getTheme(data.themeId)) || themes.getDefaultTheme();

    this.questionIndex = 0;
    this.optionCards = [];
    this.progressStars = [];
    this.questionTimers = [];
    this.answeredCurrent = false;
    this.readyForAnswer = false;
    this.demoState = 'idle';
    this.questionToken = 0;
    this.comboPlayed = false;

    const audio = AudioManager.get(this);
    audio.stopVoice();
    audio.clearInterruptedKeys();

    const maxLevel = this.difficulty.getMaxLevel(this.gameId);
    const requested = data?.level ?? this.difficulty.getLevel(this.gameId);
    this.level = Math.min(maxLevel, Math.max(1, Math.floor(requested)));

    this.roundQuestions = this.generateRound(this.level);
    if (data?.forceQuestion) this.roundQuestions[0] = data.forceQuestion;
    this.results = this.roundQuestions.map(() => null);
    this.starStates = this.roundQuestions.map(() => 'empty');

    const { width, height } = this.scale;
    this.add.image(width / 2, height / 2, `${this.theme.id}-bg`).setDisplaySize(width, height).setDepth(-20);
    audio.fadeOutMenuBgm(this, MUSIC_CONFIG.menuBgmFadeOutMs);

    this.createTopBar(width);
    const mp = this.mascotPosition();
    this.mascot = this.add.image(mp.x, mp.y, `${this.theme.id}-mascot-idle`).setDisplaySize(210, 210).setDepth(20);
    startMascotIdle(this, this.theme, this.mascot);
    this.effects = createThemeEffects({
      theme: this.theme,
      mascot: this.mascot,
      getRoundItemIds: () => this.theme.items.map((it) => it.id),
    });
    this.questionLayer = this.add.container(0, 0).setDepth(10);

    this.events.once('shutdown', () => this.cleanupTimersAndAudio());
    this.events.once('destroy', () => this.cleanupTimersAndAudio());

    if (data?.announceLevel) {
      const timer = playSequenceWithFallback(this, audio, [`level.start.${this.level}`], () => {
        this.scheduleQuestionTimer(200, () => this.startCurrentQuestion());
      });
      this.questionTimers.push(timer);
    } else {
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
        this.scene.start(SCENE_KEYS.MAP, { themeId: this.theme.id, gameId: this.gameId });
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

    const cx = width / 2;
    const barBg = this.add.graphics().setDepth(25);
    barBg.fillStyle(0xffffff, 0.92);
    barBg.fillRoundedRect(cx - 350, 48, 700, 96, 48);
    barBg.lineStyle(5, 0x90caf9, 1);
    barBg.strokeRoundedRect(cx - 350, 48, 700, 96, 48);
    this.levelLabel = this.add
      .text(cx - 232, 96, `第 ${this.level} 关`, { fontFamily: FONT_UI, fontSize: '40px', fontStyle: 'bold', color: '#0369a1' })
      .setOrigin(0.5)
      .setDepth(27);
    for (let i = 0; i < QUESTIONS_PER_ROUND; i++) {
      const star = this.add.star(cx - 100 + i * 74, 96, 5, 13, 27, 0xffffff).setDepth(26);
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
        // 重听题目：可以作答以后才响应，讲解期间不响应
        if (!this.readyForAnswer || this.demoState === 'running' || !this.currentQuestion) return;
        AudioManager.get(this).playSequence(this.questionVoiceKeys(this.currentQuestion));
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

  protected isCurrent(token: number): boolean {
    return this.scene.isActive() && token === this.questionToken;
  }

  private startCurrentQuestion(): void {
    this.clearQuestionTimers();
    this.questionLayer.removeAll(true);
    this.optionCards = [];
    this.questionToken += 1;
    const token = this.questionToken;
    this.readyForAnswer = false;
    this.answeredCurrent = false;
    AudioManager.get(this).clearInterruptedKeys();

    const q = this.roundQuestions[this.questionIndex];
    this.currentQuestion = q;
    this.wrongCount = 0;
    this.demoState = 'idle';
    this.mascot.setTexture(`${this.theme.id}-mascot-idle`);
    this.starStates[this.questionIndex] = 'current';
    this.refreshStars();

    this.renderQuestion(q);
    for (const card of this.optionCards) {
      if (card.input) card.input.enabled = false;
    }
    // 防猜题：题目语音播完后才能作答
    this.scheduleQuestionTimer(300, () => {
      if (!this.isCurrent(token)) return;
      const timer = playSequenceWithFallback(this, AudioManager.get(this), this.questionVoiceKeys(q), () => {
        if (!this.isCurrent(token)) return;
        this.revealOptions(q);
        for (const card of this.optionCards) {
          if (card.input) card.input.enabled = true;
        }
        this.readyForAnswer = true;
      });
      this.questionTimers.push(timer);
    });
  }

  /** 数字卡的 onSelect 回调。 */
  protected handleOptionSelect(value: number, card: NumberCard): void {
    const q = this.currentQuestion;
    if (!q || this.answeredCurrent || this.demoState === 'running' || !this.readyForAnswer) return;
    if (value === this.answerOf(q)) {
      this.handleCorrect(q, card);
      return;
    }

    // §5.3 答错
    this.wrongCount += 1;
    const correctCard = this.optionCards.find((c) => c.value === this.answerOf(q));
    if (this.demoState === 'done') {
      Feedback.playWrongAgain({ scene: this, card, correctCard });
      return;
    }
    const audio = AudioManager.get(this);
    const token = this.questionToken;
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
        if (!this.isCurrent(token)) return;
        this.runDemo(q, () => !this.isCurrent(token), () => {
          audio.setHoverBlocked(false);
          if (!this.isCurrent(token)) return;
          this.optionCards.forEach((c) => {
            if (c === card) c.setDisabled(true);
            else if (c === correctCard) c.setGlow(true);
            else c.setDisabled(false);
          });
          this.mascot.setTexture(`${this.theme.id}-mascot-idle`);
          this.demoState = 'done';
        });
      },
    });
    this.questionTimers.push(timer);
  }

  private handleCorrect(q: Q, card: NumberCard): void {
    const audio = AudioManager.get(this);
    const idx = this.questionIndex;
    const token = this.questionToken;
    this.answeredCurrent = true;
    this.readyForAnswer = false;
    this.clearQuestionTimers();
    this.optionCards.forEach((c) => {
      if (c !== card && c.input) c.input.enabled = false;
    });

    const firstTry = this.wrongCount === 0;
    this.results[idx] = firstTry;
    this.difficulty.recordAnswer(this.gameId, this.level, firstTry);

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
      voiceKeys = [...this.answerVoiceKeys(q), isCombo ? 'fx.combo' : this.pickPraiseKey()];
    } else {
      card.setState('selected');
      Feedback.nod(this, this.theme, this.mascot);
      this.starStates[idx] = 'gray';
      this.refreshStars();
      effectsDone = true;
      voiceKeys = ['fb.ok', ...this.answerVoiceKeys(q)];
    }

    void this.playCorrectExtra(q, card).then(() => {
      if (!this.isCurrent(token)) return;
      const timer = playSequenceWithFallback(this, audio, voiceKeys, () => {
        voiceDone = true;
        maybeAdvance();
      });
      this.questionTimers.push(timer);
    });

    // §6.3 推进兜底：最多 9 秒一定进入下一题
    this.advanceGuardTimer?.remove(false);
    this.advanceGuardTimer = this.time.delayedCall(ADVANCE_GUARD_MS, () => {
      if (this.answeredCurrent && this.currentQuestion === q && this.scene.isActive()) {
        audio.advanceGuardFiredCount += 1;
        console.warn(`[${this.scene.key}] advance guard fired`, {
          questionIndex: this.questionIndex,
          currentVoiceKey: audio.getCurrentVoiceKey(),
          voiceDone,
          effectsDone,
        });
        this.advanceToNextQuestion();
      }
    });
  }

  private pickPraiseKey(): string {
    const list = this.theme.voice.praise;
    return list.length > 0 ? list[Math.floor(Math.random() * list.length)] : 'praise.common.1';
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

  private finishRound(): void {
    const firstTryCount = this.results.filter((r) => r === true).length;
    this.progress.setRoundRecord(
      this.gameId,
      this.roundQuestions.map((q) => this.signature(q)),
      this.roundQuestions.filter((_, i) => this.results[i] === false).map((q) => this.signature(q)),
    );
    const round = this.difficulty.onRoundEnd(this.gameId, this.level, firstTryCount);
    const data: RewardSceneData = {
      themeId: this.theme.id,
      gameId: this.gameId,
      results: this.results.map((r) => r === true),
      level: round.level,
      newlyCleared: round.newlyCleared,
      unlockedNext: round.unlockedNext,
    };
    this.scene.start(SCENE_KEYS.REWARD, data);
  }

  private refreshStars(): void {
    this.progressStars.forEach((star, idx) => {
      const style = STAR_STYLE[this.starStates[idx] ?? 'empty'];
      star.setFillStyle(style.fill).setStrokeStyle(style.strokeWidth, style.stroke).setScale(style.scale);
    });
  }

  protected scheduleQuestionTimer(delay: number, callback: () => void): Phaser.Time.TimerEvent {
    const timer = this.time.delayedCall(delay, callback);
    this.questionTimers.push(timer);
    return timer;
  }

  private clearQuestionTimers(): void {
    for (const timer of this.questionTimers) timer.remove(false);
    this.questionTimers = [];
    this.advanceGuardTimer?.remove(false);
    this.advanceGuardTimer = undefined;
  }

  private cleanupTimersAndAudio(): void {
    this.questionToken += 1;
    this.clearQuestionTimers();
    AudioManager.get(this).stopVoice();
  }
}
