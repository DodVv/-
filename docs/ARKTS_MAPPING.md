# 「掌中乾坤」鸿蒙 HarmonyOS NEXT (ArkTS / API 12+) 落地架构映射

本原型严格面向鸿蒙 ArkUI 声明式范式与 Canvas/XComponent 渲染模型进行解耦设计，定版后可按以下映射表零返工迁移至 DevEco Studio 工程。

---

## 1. 核心架构一对一映射表

| Web 原型模块 | 鸿蒙 ArkTS (API 12+) 对应方案 | 说明 |
| :--- | :--- | :--- |
| `js/core/state.js` | `@ObservedV2` + `@Trace` 状态类 | `clenchLeft` / `clenchRight` 驱动帧动画与工作台切换 |
| `js/core/qimen.js` | 纯 TypeScript 领域模块 (`ets/model/QiMenEngine.ts`) | 算法零 DOM 依赖，可直接原封不动复制进鸿蒙工程 |
| `js/core/maoEngine.js` | `ets/model/MaoStrategyEngine.ts` + 端侧/云端大模型流式接口 | 本地兜底模板与远程蒸馏 API 无缝切换 |
| `js/v1/handArtV1.js` | 5 帧仰掌透明 PNG 序列（`open`→`curl1`→`curl2`→`curl3`→`fist`）+ ArkUI `<Canvas>` 掌面书法/八卦/红星叠加与 `hitZones` 悬停动效 | 前臂与袖口 1:1 锁定，手部绝不用几何拼接；`zone.route` 直接映射鸿蒙 `NavPathStack` 子页路由 |
| `js/v1/fontsV1.js` | `font.registerFont` 注册离线子集化书法字体（`rawfile/fonts/*.woff2`） | 与 Web 端同源字形，零网络依赖 |
| `js/core/clenchController.js` | `GestureGroup(GestureMode.Parallel, TapGesture, LongPressGesture)` | 配合 `@kit.SensorServiceKit` (`vibrator.startVibration`) 提供线性压感反馈 |
| `wide / harmony` 双态 | `BreakpointSystem` (`sm` / `md` / `lg` 栅格断点) | 一次开发多端部署：手机竖屏错落双掌，平板/PC 宽屏对峙双掌 |

---

## 2. 鸿蒙核心代码骨架参考

### 2.1 双掌手势与弹性松掌 (`HandPortalPage.ets`)

```ts
import { curves } from '@kit.ArkUI';
import { vibrator } from '@kit.SensorServiceKit';

@Entry
@ComponentV2
struct HandPortalPage {
  @Local leftClench: number = 0;
  @Local rightClench: number = 0;
  @Local activeRoute: 'portal' | 'qimen' | 'strategy' = 'portal';
  private settings: RenderingContextSettings = new RenderingContextSettings(true);
  private ctx: CanvasRenderingContext2D = new CanvasRenderingContext2D(this.settings);

  private triggerClenchBurst(hand: 'left' | 'right') {
    vibrator.startVibration({ type: 'preset', effectId: 'haptic.effect.hard', count: 1 }, { usage: 'touch' });
    this.getUIContext().animateTo({ curve: curves.springMotion(0.55, 0.85) }, () => {
      if (hand === 'left') this.leftClench = 1;
      else this.rightClench = 1;
    });
    setTimeout(() => {
      this.activeRoute = hand === 'left' ? 'qimen' : 'strategy';
    }, 320);
  }

  private releaseBackToPortal() {
    this.activeRoute = 'portal';
    this.getUIContext().animateTo({ curve: curves.springMotion(0.62, 0.82) }, () => {
      this.leftClench = 0;
      this.rightClench = 0;
    });
  }

  build() {
    Stack() {
      Canvas(this.ctx)
        .width('100%')
        .height('100%')
        .onReady(() => {
          // 绑定 60fps/120fps 渲染循环，调用与 Web 1:1 对齐的骨骼投影绘手
        })

      // 左掌交互热区（支持单击流畅攥拳 + 长按蓄力渐进攥紧）
      Column()
        .width('44%')
        .height('60%')
        .position({ x: '4%', y: '22%' })
        .gesture(
          GestureGroup(GestureMode.Parallel,
            TapGesture().onAction(() => this.triggerClenchBurst('left')),
            LongPressGesture({ repeat: true, duration: 100 })
              .onAction(() => {
                this.leftClench = Math.min(1, this.leftClench + 0.09);
                if (this.leftClench >= 1) this.triggerClenchBurst('left');
              })
              .onActionEnd(() => {
                if (this.leftClench < 0.85) {
                  this.getUIContext().animateTo({ curve: curves.springMotion(0.6, 0.8) }, () => {
                    this.leftClench = 0;
                  });
                }
              })
          )
        )
    }
    .backgroundColor('#F3F2EC') // V1 月白冷玉宣纸底
  }
}
```
