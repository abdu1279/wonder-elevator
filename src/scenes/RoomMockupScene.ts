import Phaser from 'phaser';
import { LAYOUT, PALETTE } from '../config/gameConfig';
import { mountIllustratedCafeRoom, type AnimatedCafeRoom } from '../game/CafeRoomShowcase';
import { charTextureKey } from '../game/AssetLoader';
import { saveManager } from '../state/saveManager';

/**
 * Dedicated visual approval showcase for ONE finished illustrated room (Cozy Cafe)
 * demonstrating 4 depth layers, 8+ detailed objects, animated life, 40% larger character,
 * and bigger, clearer destination bubble & patience bar.
 */
export class RoomMockupScene extends Phaser.Scene {
  private heroRoom!: AnimatedCafeRoom;
  private elapsed = 0;
  private patienceFill!: Phaser.GameObjects.Graphics;

  constructor() {
    super('RoomMockupScene');
  }

  public create(): void {
    const lang = saveManager.get().settings.language;
    const isRtl = lang === 'ar';

    // Warm navy backdrop
    const bg = this.add.graphics();
    bg.fillGradientStyle(PALETTE.navyDeep, PALETTE.navyDeep, PALETTE.navy, PALETTE.navy, 1);
    bg.fillRect(0, 0, LAYOUT.width, LAYOUT.height);

    // Header title
    this.add
      .text(540, 88, isRtl ? 'نموذج غرفة واحدة: المقهى الدافئ' : 'Room Mockup: Cozy Cafe', {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '54px',
        fontStyle: '800',
        color: PALETTE.goldHex,
        rtl: isRtl,
      })
      .setOrigin(0.5);

    this.add
      .text(
        540,
        152,
        isRtl
          ? '٤ طبقات عمق • إضاءة وحركة • شخصيات أكبر ٤٠٪ • فقاعات أوضح'
          : '4 Depth Layers • Living Details • 40% Larger Character • Clearer HUD',
        {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '28px',
          fontStyle: '600',
          color: PALETTE.creamHex,
          rtl: isRtl,
        },
      )
      .setOrigin(0.5)
      .setAlpha(0.88);

    // Framed Hero Room Showcase (960 x 768 — 2.4x crisp close-up)
    const roomW = 960;
    const roomH = 768;
    const roomX = (LAYOUT.width - roomW) / 2;
    const roomY = 216;

    const frame = this.add.graphics().setDepth(5);
    frame.fillStyle(0x0b1220, 0.5);
    frame.fillRoundedRect(roomX - 10, roomY - 8, roomW + 28, roomH + 28, 28);
    frame.fillStyle(PALETTE.navy, 1);
    frame.fillRoundedRect(roomX - 14, roomY - 14, roomW + 28, roomH + 28, 24);
    frame.lineStyle(6, PALETTE.gold, 1);
    frame.strokeRoundedRect(roomX - 14, roomY - 14, roomW + 28, roomH + 28, 24);

    // Mount the 4-layer Cozy Cafe room (backDepth=10, character=20, fgDepth=30)
    this.heroRoom = mountIllustratedCafeRoom(this, roomX, roomY, roomW, roomH, 10, 30);

    // Depth 3: 40% Larger Kenney Character standing naturally on the wooden floor
    const charX = roomX + 510;
    const charY = roomY + roomH - 58;
    const charSprite = this.add
      .sprite(charX, charY, charTextureKey('femaleAdventurer', 'cheer0'))
      .setOrigin(0.5, 1)
      .setScale(1.85)
      .setDepth(20);

    this.tweens.add({
      targets: charSprite,
      y: charY - 8,
      duration: 1200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Bigger, bolder destination bubble + chunky patience bar above character
    const bubbleY = charY - 470;
    const bubbleGfx = this.add.graphics().setDepth(35);
    // Speech pointer triangle
    bubbleGfx.fillStyle(PALETTE.cream, 1);
    bubbleGfx.fillTriangle(charX - 18, bubbleY + 46, charX + 18, bubbleY + 46, charX, bubbleY + 70);
    bubbleGfx.lineStyle(6, PALETTE.navy, 1);
    bubbleGfx.strokeTriangle(charX - 18, bubbleY + 46, charX + 18, bubbleY + 46, charX, bubbleY + 70);
    // Rounded speech pill
    bubbleGfx.fillStyle(PALETTE.cream, 1);
    bubbleGfx.fillRoundedRect(charX - 66, bubbleY - 44, 132, 94, 24);
    bubbleGfx.lineStyle(7, PALETTE.navy, 1);
    bubbleGfx.strokeRoundedRect(charX - 66, bubbleY - 44, 132, 94, 24);
    // Gold destination circle inside pill
    bubbleGfx.fillStyle(PALETTE.gold, 1);
    bubbleGfx.fillCircle(charX, bubbleY + 3, 34);
    bubbleGfx.lineStyle(4, PALETTE.navy, 1);
    bubbleGfx.strokeCircle(charX, bubbleY + 3, 34);

    this.add
      .text(charX, bubbleY + 3, '5', {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '46px',
        fontStyle: '800',
        color: PALETTE.navyHex,
      })
      .setOrigin(0.5)
      .setDepth(36);

    // Chunky high-contrast patience bar below bubble
    const barBg = this.add.graphics().setDepth(35);
    barBg.fillStyle(PALETTE.navy, 1);
    barBg.fillRoundedRect(charX - 72, bubbleY + 76, 144, 24, 12);
    this.patienceFill = this.add.graphics().setDepth(36);

    // Bottom info card summarizing the 4 depth layers & animated details
    const cardY = 1060;
    const card = this.add.graphics().setDepth(10);
    card.fillStyle(PALETTE.cream, 0.97);
    card.fillRoundedRect(60, cardY, 960, 790, 32);
    card.lineStyle(7, PALETTE.gold, 1);
    card.strokeRoundedRect(60, cardY, 960, 790, 32);

    const sectionTitle = isRtl ? 'تفاصيل الطبقات والحياة داخل الغرفة' : 'Depth Layers & Living Details';
    this.add
      .text(540, cardY + 62, sectionTitle, {
        fontFamily: '"Baloo Bhaijaan 2", sans-serif',
        fontSize: '40px',
        fontStyle: '800',
        color: PALETTE.navyHex,
        rtl: isRtl,
      })
      .setOrigin(0.5)
      .setDepth(11);

    const itemsAr = [
      '١. الخلفية: ورق جدران مقلّم، خشب منقوش، نافذة مقوّسة بأشعة شمس وسجادة.',
      '٢. الأثاث الخلفي: بار إسبريسو رخامي، ماكينة قهوة نحاسية، قبة كرواسون، سبورة ورفوف.',
      '٣. الحياة والحركة: مصابيح متوهجة، قطة نائمة تتنفس، بخار صاعد، ساعة تدق، ستائر ونبتة تتمايل.',
      '٤. العمق الأمامي: طاولة مقهى بكوب لاتيه وأوراق لبلاب أمام الشخصية (+٤٠٪ حجم).',
    ];
    const itemsEn = [
      '1. Wall: Striped wallpaper, wainscoted oak panels, arched sunny window & woven rug.',
      '2. Back Furniture: Marble espresso bar, brass coffee machine, pastry dome, chalkboard & shelves.',
      '3. Living Motion: Glowing lamps, breathing cat, rising steam, ticking clock, swaying curtains & plant.',
      '4. Foreground Depth: Bistro table with steaming latte & trailing ivy in front of 40% larger character.',
    ];

    const list = isRtl ? itemsAr : itemsEn;
    list.forEach((line, idx) => {
      this.add
        .text(isRtl ? 970 : 110, cardY + 145 + idx * 145, line, {
          fontFamily: '"Baloo Bhaijaan 2", sans-serif',
          fontSize: '31px',
          fontStyle: '700',
          color: PALETTE.darkText,
          rtl: isRtl,
          align: isRtl ? 'right' : 'left',
          wordWrap: { width: 860 },
          lineSpacing: 8,
        })
        .setOrigin(isRtl ? 1 : 0, 0)
        .setDepth(11);
    });

    (window as unknown as { __SCENE_READY__?: string }).__SCENE_READY__ = 'RoomMockupScene';
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta / 1000, 0.05);
    this.elapsed += dt;
    this.heroRoom.update(dt);

    // Draw lively patience bar (~74% full, teal)
    const charX = (LAYOUT.width - 960) / 2 + 510;
    const barY = 216 + 768 - 58 - 470 + 80;
    this.patienceFill.clear();
    this.patienceFill.fillStyle(PALETTE.teal, 1);
    this.patienceFill.fillRoundedRect(charX - 68, barY, 102, 16, 8);
  }
}
