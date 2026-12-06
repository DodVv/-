import { ChartApi } from '../services/ChartApi';
import { PalaceCard } from '../components/PalaceCard';
import { BRANCH_NAMES, TOPIC_KEYS, TOPIC_LABELS } from '../model/ChartData';
import type { ChartData, ChartMeta, ChartRequest, PalaceData } from '../model/ChartData';
import { SAMPLE_CHART, SAMPLE_META } from '../data/SampleChart';

/**
 * M3 演示页：出生信息 → 排盘 → 十二宫 → 解读。
 *
 * 打开即为内置示例盘（不联网也能看）；
 * 「在线排盘」「生成解读」需要本机跑着 server-chart（模拟器访问宿主机用 10.0.2.2）。
 */
@Entry
@Component
struct Index {
  @State serverUrl: string = 'http://10.0.2.2:8787';
  @State name: string = '示例';
  @State gender: string = 'male';
  @State year: string = '1990';
  @State month: string = '6';
  @State day: string = '15';
  @State clockHour: string = '14';
  @State clockMinute: string = '30';
  @State unknownTime: boolean = false;
  @State longitude: string = '116.4';

  @State chart: ChartData = SAMPLE_CHART;
  @State meta: ChartMeta = SAMPLE_META;
  @State warnings: string[] = SAMPLE_META.warnings;
  @State status: string = '已载入本地示例盘（无需联网）。改好参数可点「在线排盘」。';
  @State busy: boolean = false;

  @State topicIndex: number = 0;
  @State interpretText: string = '';
  @State interpretStatus: string = '';
  @State interpretBusy: boolean = false;

  private topicOptions: SelectOption[] = [
    { value: '命格总览' },
    { value: '性格特质' },
    { value: '感情婚姻' },
    { value: '事业职业' },
    { value: '财富运势' },
    { value: '健康状况' },
    { value: '兄弟合伙' },
    { value: '子女缘分' },
    { value: '迁移外出' },
    { value: '人际贵人' },
    { value: '田宅不动产' },
    { value: '精神福德' },
    { value: '父母长辈' }
  ];

  build() {
    Scroll() {
      Column({ space: 10 }) {
        Text('每日一算 · 命盘 Demo')
          .fontSize(20)
          .fontWeight(FontWeight.Bold)
          .width('100%')
        Text('M3 演示：ArkTS 页面 + server-chart 接口。内置示例盘离线可看。')
          .fontSize(11)
          .fontColor('#888888')
          .width('100%')

        // ── 服务地址 ──
        Row({ space: 6 }) {
          Text('服务地址').width(58).fontSize(13)
          TextInput({ text: this.serverUrl, placeholder: 'http://10.0.2.2:8787' })
            .layoutWeight(1)
            .fontSize(12)
            .onChange((value: string) => {
              this.serverUrl = value.trim();
            })
        }
        .width('100%')

        // ── 姓名 + 性别 ──
        Row({ space: 6 }) {
          Text('姓名').width(58).fontSize(13)
          TextInput({ text: this.name })
            .layoutWeight(1)
            .fontSize(13)
            .onChange((value: string) => {
              this.name = value;
            })
          Radio({ value: 'male', group: 'gender' })
            .checked(this.gender === 'male')
            .onChange((checked: boolean) => {
              if (checked) {
                this.gender = 'male';
              }
            })
          Text('男').fontSize(12)
          Radio({ value: 'female', group: 'gender' })
            .checked(this.gender === 'female')
            .onChange((checked: boolean) => {
              if (checked) {
                this.gender = 'female';
              }
            })
          Text('女').fontSize(12)
        }
        .width('100%')

        // ── 日期 ──
        Row({ space: 4 }) {
          Text('出生').width(58).fontSize(13)
          TextInput({ text: this.year }).width(76).fontSize(12).type(InputType.Number)
            .padding({ left: 8, right: 8 })
            .onChange((value: string) => {
              this.year = value;
            })
          Text('年').fontSize(12)
          TextInput({ text: this.month }).width(48).fontSize(12).type(InputType.Number)
            .padding({ left: 8, right: 8 })
            .onChange((value: string) => {
              this.month = value;
            })
          Text('月').fontSize(12)
          TextInput({ text: this.day }).width(48).fontSize(12).type(InputType.Number)
            .padding({ left: 8, right: 8 })
            .onChange((value: string) => {
              this.day = value;
            })
          Text('日').fontSize(12)
        }
        .width('100%')

        // ── 时分 + 时辰不详 ──
        Row({ space: 4 }) {
          Text('时间').width(58).fontSize(13)
          TextInput({ text: this.clockHour }).width(52).fontSize(12).type(InputType.Number)
            .padding({ left: 8, right: 8 })
            .onChange((value: string) => {
              this.clockHour = value;
            })
          Text(':').fontSize(12)
          TextInput({ text: this.clockMinute }).width(52).fontSize(12).type(InputType.Number)
            .padding({ left: 8, right: 8 })
            .onChange((value: string) => {
              this.clockMinute = value;
            })
          Blank()
          Text('时辰不详').fontSize(13)
          Toggle({ type: ToggleType.Switch, isOn: this.unknownTime })
            .onChange((isOn: boolean) => {
              this.unknownTime = isOn;
            })
        }
        .width('100%')

        // ── 经度 ──
        Row({ space: 6 }) {
          Text('经度').width(58).fontSize(13)
          TextInput({ text: this.longitude }).width(110).fontSize(12).type(InputType.NUMBER_DECIMAL)
            .padding({ left: 8, right: 8 })
            .onChange((value: string) => {
              this.longitude = value;
            })
          Text('东经，用于真太阳时').fontSize(11).fontColor('#999999')
        }
        .width('100%')

        Row({ space: 10 }) {
          Button(this.busy ? '排盘中…' : '在线排盘')
            .enabled(!this.busy)
            .onClick(() => {
              this.onChart();
            })
          Button('重新载入示例')
            .onClick(() => {
              this.loadSample();
            })
        }
        .width('100%')

        Text(this.status)
          .fontSize(12)
          .fontColor(this.status.indexOf('失败') >= 0 ? '#c0392b' : '#666666')
          .width('100%')

        // ── 命盘摘要 ──
        Column({ space: 3 }) {
          Text(this.chartSummary())
            .fontSize(13)
            .width('100%')
          Text(this.metaSummary())
            .fontSize(12)
            .fontColor('#666666')
            .width('100%')
          Text('命宫 ' + BRANCH_NAMES[this.chart.mingGongBranch] + '　身宫 ' +
            BRANCH_NAMES[this.chart.shenGongBranch] + '　' + this.chart.wuxingJuName)
            .fontSize(13)
            .fontWeight(FontWeight.Medium)
            .width('100%')
        }
        .width('100%')
        .padding(10)
        .borderRadius(8)
        .backgroundColor('#f2f5f8')

        ForEach(this.warnings, (warning: string) => {
          Text('· ' + warning)
            .fontSize(11)
            .fontColor('#a86b00')
            .width('100%')
        }, (warning: string) => warning)

        // ── 十二宫 ──
        Flex({ wrap: FlexWrap.Wrap, justifyContent: FlexAlign.SpaceBetween }) {
          ForEach(this.chart.palaces, (palace: PalaceData) => {
            Column() {
              PalaceCard({ palace: palace, isMing: palace.branch === this.chart.mingGongBranch })
            }
            .width('48.5%')
            .margin({ top: 6 })
          }, (palace: PalaceData) => palace.branch.toString())
        }
        .width('100%')

        // ── 解读 ──
        Row({ space: 8 }) {
          Text('解读').fontSize(13)
          Select(this.topicOptions)
            .selected(this.topicIndex)
            .value(TOPIC_LABELS[this.topicIndex])
            .font({ size: 12 })
            .onSelect((index: number) => {
              this.topicIndex = index;
            })
          Button(this.interpretBusy ? '生成中…' : '生成解读')
            .enabled(!this.interpretBusy)
            .fontSize(12)
            .onClick(() => {
              this.onInterpret();
            })
        }
        .width('100%')

        Text(this.interpretStatus)
          .fontSize(11)
          .fontColor('#888888')
          .width('100%')

        Text(this.interpretText)
          .fontSize(13)
          .width('100%')
          .padding(10)
          .borderRadius(8)
          .backgroundColor('#ffffff')
          .border({ width: 1, color: '#e1e6eb' })
      }
      .padding(16)
      .width('100%')
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#f7f8fa')
  }

  private chartSummary(): string {
    const birth = this.chart.birthInfo;
    const genderText: string = birth.gender === 'male' ? '男' : '女';
    return '公历 ' + birth.year + '-' + birth.month + '-' + birth.day + ' ' +
      BRANCH_NAMES[birth.hour] + '时（索引 ' + birth.hour + '） · ' + genderText;
  }

  private metaSummary(): string {
    const correction: string = this.meta.trueSolarUsed
      ? '真太阳时已校正（经度修正 ' + this.meta.longitudeCorrectionMinutes.toFixed(1) + ' 分）'
      : '未做真太阳时校正';
    const timeNote: string = this.meta.unknownTime ? '时辰不详' : '时辰已定';
    const dayNote: string = this.meta.dayOffset === 0 ? '' : '，排盘日偏移 ' + this.meta.dayOffset + ' 天';
    return correction + ' · ' + timeNote + dayNote;
  }

  private loadSample(): void {
    this.chart = SAMPLE_CHART;
    this.meta = SAMPLE_META;
    this.warnings = SAMPLE_META.warnings;
    this.status = '已载入本地示例盘（无需联网）。';
    this.interpretText = '';
    this.interpretStatus = '';
  }

  private async onChart(): Promise<void> {
    if (this.busy) {
      return;
    }
    this.busy = true;
    this.status = '排盘中…';
    try {
      const request: ChartRequest = {
        name: this.name,
        gender: this.gender,
        year: Number(this.year),
        month: Number(this.month),
        day: Number(this.day),
        clockHour: Number(this.clockHour),
        clockMinute: Number(this.clockMinute),
        unknownTime: this.unknownTime,
        longitude: this.longitude.length === 0 ? undefined : Number(this.longitude)
      };
      const response = await ChartApi.fetchChart(this.serverUrl, request);
      this.chart = response.chart;
      this.meta = response.meta;
      this.warnings = response.meta.warnings;
      this.status = response.chartId === null
        ? '排盘完成（未保存）'
        : '排盘完成，记录已保存';
      this.interpretText = '';
      this.interpretStatus = '';
    } catch (error) {
      const err = error as Error;
      this.status = '排盘失败：' + (err.message !== undefined ? err.message : '未知错误');
    } finally {
      this.busy = false;
    }
  }

  private async onInterpret(): Promise<void> {
    if (this.interpretBusy) {
      return;
    }
    this.interpretBusy = true;
    this.interpretText = '';
    this.interpretStatus = '生成中…（首次可能要几秒）';
    try {
      const response = await ChartApi.interpret(this.serverUrl, this.chart, TOPIC_KEYS[this.topicIndex]);
      this.interpretText = response.text;
      this.interpretStatus = (response.cached ? '来自缓存' : '新生成') + ' · 主题 ' + response.label +
        ' · 模型 ' + response.model;
    } catch (error) {
      const err = error as Error;
      this.interpretStatus = '生成失败：' + (err.message !== undefined ? err.message : '未知错误');
    } finally {
      this.interpretBusy = false;
    }
  }
}
