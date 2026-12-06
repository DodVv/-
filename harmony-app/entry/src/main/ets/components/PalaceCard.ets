import { BRANCH_NAMES } from '../model/ChartData';
import type { PalaceData, StarData } from '../model/ChartData';

/** 单宫卡片：宫名 + 星曜（亮度 / 四化）。只负责展示，不做业务。 */
@Component
export struct PalaceCard {
  @Prop palace: PalaceData;
  @Prop isMing: boolean;

  build() {
    Column({ space: 2 }) {
      Row() {
        Text(BRANCH_NAMES[this.palace.branch] + '宫')
          .fontSize(11)
          .fontColor('#888')
        Blank()
        Text(this.palace.name)
          .fontSize(11)
          .fontColor(this.isMing ? '#d4a017' : '#888')
      }
      .width('100%')

      Flex({ wrap: FlexWrap.Wrap }) {
        ForEach(this.palace.stars, (star: StarData) => {
          Text(this.starLabel(star))
            .fontSize(10)
            .fontColor(this.starColor(star))
            .margin({ right: 5, top: 1 })
        }, (star: StarData) => star.name)
      }
      .width('100%')
    }
    .width('100%')
    .padding(7)
    .borderRadius(8)
    .backgroundColor('#ffffff')
    .border({ width: this.isMing ? 2 : 1, color: this.isMing ? '#d4a017' : '#d8dde3' })
  }

  private starLabel(star: StarData): string {
    let label: string = star.name;
    if (star.brightnessRaw !== undefined && star.brightnessRaw.length > 0) {
      label = label + '(' + star.brightnessRaw + ')';
    }
    if (star.siHua !== undefined && star.siHua.length > 0) {
      label = label + '[' + star.siHua + ']';
    }
    return label;
  }

  private starColor(star: StarData): string {
    if (star.siHua !== undefined && star.siHua.length > 0) {
      return '#c0392b';
    }
    if (star.type === 'major') {
      return '#1f4e79';
    }
    return '#666666';
  }
}
