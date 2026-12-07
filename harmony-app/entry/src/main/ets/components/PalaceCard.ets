import { BRANCH_NAMES } from '../model/ChartData';
import type { PalaceData, StarData } from '../model/ChartData';

/** 单宫卡片：宫名 + 标识（命/身/大限）+ 星曜（亮度 / 四化）+ 大限年龄。 */
@Component
export struct PalaceCard {
  @Prop palace: PalaceData;
  @Prop isMing: boolean;
  @Prop isShen: boolean = false;
  @Prop isDaXian: boolean = false;
  @Prop isSelected: boolean = false;

  build() {
    Column({ space: 3 }) {
      Row({ space: 4 }) {
        Text(BRANCH_NAMES[this.palace.branch] + '宫')
          .fontSize(11)
          .fontColor('#666666')
        if (this.isMing) {
          Text('命')
            .fontSize(9)
            .fontColor('#ffffff')
            .backgroundColor('#d4a017')
            .padding({ left: 3, right: 3, top: 1, bottom: 1 })
            .borderRadius(3)
        }
        if (this.isShen) {
          Text('身')
            .fontSize(9)
            .fontColor('#ffffff')
            .backgroundColor('#2e7d32')
            .padding({ left: 3, right: 3, top: 1, bottom: 1 })
            .borderRadius(3)
        }
        if (this.isDaXian) {
          Text('限')
            .fontSize(9)
            .fontColor('#ffffff')
            .backgroundColor('#1f4e79')
            .padding({ left: 3, right: 3, top: 1, bottom: 1 })
            .borderRadius(3)
        }
        Blank()
        Text(this.palace.name)
          .fontSize(11)
          .fontWeight(this.isMing ? FontWeight.Bold : FontWeight.Normal)
          .fontColor(this.isMing ? '#b8860b' : '#444444')
      }
      .width('100%')

      Flex({ wrap: FlexWrap.Wrap }) {
        if (this.palace.stars.length === 0) {
          Text(this.emptyHint())
            .fontSize(10)
            .fontColor('#999999')
        } else {
          ForEach(this.palace.stars, (star: StarData) => {
            Text(this.starLabel(star))
              .fontSize(10)
              .fontColor(this.starColor(star))
              .margin({ right: 5, top: 1 })
          }, (star: StarData) => star.name)
        }
      }
      .width('100%')

      if (this.palace.daXianAge !== undefined && this.palace.daXianAge.length === 2) {
        Row() {
          if (this.palace.isEmpty && this.palace.borrowedStars !== undefined && this.palace.borrowedStars.length > 0) {
            Text('借:' + this.palace.borrowedStars.join('/'))
              .fontSize(9)
              .fontColor('#888888')
          }
          Blank()
          Text(this.palace.daXianAge[0].toString() + '-' + this.palace.daXianAge[1].toString() + '岁')
            .fontSize(9)
            .fontColor('#999999')
        }
        .width('100%')
      }
    }
    .width('100%')
    .padding(7)
    .borderRadius(8)
    .backgroundColor(this.isSelected ? '#eef4fb' : '#ffffff')
    .border({
      width: this.isSelected || this.isMing ? 2 : 1,
      color: this.isSelected ? '#1f4e79' : (this.isMing ? '#d4a017' : '#d8dde3')
    })
  }

  private emptyHint(): string {
    if (this.palace.borrowedStars !== undefined && this.palace.borrowedStars.length > 0) {
      return '空宫（借对宫：' + this.palace.borrowedStars.join('、') + '）';
    }
    return '空宫';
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
