import { ChartApi } from '../services/ChartApi';
import { PalaceCard } from '../components/PalaceCard';
import { BRANCH_NAMES, STEM_NAMES, TOPIC_KEYS, TOPIC_LABELS } from '../model/ChartData';
import type {
  ChartAnalysis,
  ChartData,
  ChartMeta,
  ChartRequest,
  ChartSummaryItem,
  InterpretBasis,
  PalaceData,
  PatternData
} from '../model/ChartData';
import { SAMPLE_ANALYSIS, SAMPLE_CHART, SAMPLE_META } from '../data/SampleChart';

interface CityPreset {
  label: string;
  longitude: string;
}

const CITY_PRESETS: CityPreset[] = [
  { label: '北京', longitude: '116.4' },
  { label: '上海', longitude: '121.47' },
  { label: '广州', longitude: '113.26' },
  { label: '成都', longitude: '104.06' },
  { label: '乌鲁木齐', longitude: '87.6' }
];

/**
 * M3 核心页面：出生录入 → 排盘与格局分析 → 十二宫展示 → 大模型深度分析。
 *
 * 打开即为内置示例盘（离线可看）；
 * 联调后端时默认使用模拟器宿主机回环地址 10.0.2.2:8787。
 */
@Entry
@Component
struct Index {
  @State serverUrl: string = 'http://10.0.2.2:8787';
  @State serverStatus: string = '未检测（可点「检测服务」查看大模型状态）';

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
  @State analysis: ChartAnalysis = SAMPLE_ANALYSIS;
  @State warnings: string[] = SAMPLE_META.warnings;
  @State status: string = '已载入本地示例盘（无需联网）。改好参数可点「在线排盘」。';
  @State busy: boolean = false;

  @State selectedPalaceBranch: number = SAMPLE_CHART.mingGongBranch;
  @State expandedPatternName: string = '';

  @State showHistory: boolean = false;
  @State historyBusy: boolean = false;
  @State historyItems: ChartSummaryItem[] = [];
  @State historyError: string = '';

  @State topicIndex: number = 0;
  @State targetYear: string = '2026';
  @State question: string = '';
  @State interpretText: string = '';
  @State interpretBasis: InterpretBasis | null = null;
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
        Text('每日一算 · 紫微排盘与智能分析')
          .fontSize(20)
          .fontWeight(FontWeight.Bold)
          .width('100%')
        Text('传统术数文化科普与算法演示工具 · M3 排盘与大模型分析闭环')
          .fontSize(11)
          .fontColor('#888888')
          .width('100%')

        // ── 服务地址与连通检测 ──
        Column({ space: 4 }) {
          Row({ space: 6 }) {
            Text('服务地址').width(58).fontSize(12)
            TextInput({ text: this.serverUrl, placeholder: 'http://10.0.2.2:8787' })
              .layoutWeight(1)
              .fontSize(12)
              .onChange((value: string) => {
                this.serverUrl = value.trim();
              })
            Button('检测')
              .fontSize(11)
              .height(30)
              .onClick(() => {
                this.onCheckHealth();
              })
          }
          .width('100%')

          Text(this.serverStatus)
            .fontSize(11)
            .fontColor('#666666')
            .width('100%')
        }
        .width('100%')
        .padding(8)
        .borderRadius(8)
        .backgroundColor('#ffffff')
        .border({ width: 1, color: '#e5e9ef' })

        // ── 出生信息录入 ──
        Column({ space: 8 }) {
          Row({ space: 6 }) {
            Text('姓名').width(46).fontSize(13)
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

          Row({ space: 4 }) {
            Text('出生').width(46).fontSize(13)
            TextInput({ text: this.year }).width(72).fontSize(12).type(InputType.Number)
              .padding({ left: 6, right: 6 })
              .onChange((value: string) => {
                this.year = value;
              })
            Text('年').fontSize(12)
            TextInput({ text: this.month }).width(46).fontSize(12).type(InputType.Number)
              .padding({ left: 6, right: 6 })
              .onChange((value: string) => {
                this.month = value;
              })
            Text('月').fontSize(12)
            TextInput({ text: this.day }).width(46).fontSize(12).type(InputType.Number)
              .padding({ left: 6, right: 6 })
              .onChange((value: string) => {
                this.day = value;
              })
            Text('日').fontSize(12)
          }
          .width('100%')

          Row({ space: 4 }) {
            Text('时间').width(46).fontSize(13)
            TextInput({ text: this.clockHour }).width(50).fontSize(12).type(InputType.Number)
              .padding({ left: 6, right: 6 })
              .onChange((value: string) => {
                this.clockHour = value;
              })
            Text(':').fontSize(12)
            TextInput({ text: this.clockMinute }).width(50).fontSize(12).type(InputType.Number)
              .padding({ left: 6, right: 6 })
              .onChange((value: string) => {
                this.clockMinute = value;
              })
            Blank()
            Text('时辰不详').fontSize(12)
            Toggle({ type: ToggleType.Switch, isOn: this.unknownTime })
              .onChange((isOn: boolean) => {
                this.unknownTime = isOn;
              })
          }
          .width('100%')

          Row({ space: 6 }) {
            Text('经度').width(46).fontSize(13)
            TextInput({ text: this.longitude }).width(96).fontSize(12).type(InputType.NUMBER_DECIMAL)
              .padding({ left: 6, right: 6 })
              .onChange((value: string) => {
                this.longitude = value;
              })
            Text('东经，用于真太阳时').fontSize(11).fontColor('#888888')
          }
          .width('100%')

          Flex({ wrap: FlexWrap.Wrap }) {
            Text('常用城市：').fontSize(11).fontColor('#777777').margin({ top: 4, right: 4 })
            ForEach(CITY_PRESETS, (city: CityPreset) => {
              Text(city.label)
                .fontSize(11)
                .fontColor('#1f4e79')
                .backgroundColor('#eef4fb')
                .padding({ left: 7, right: 7, top: 3, bottom: 3 })
                .borderRadius(10)
                .margin({ right: 6, top: 2 })
                .onClick(() => {
                  this.longitude = city.longitude;
                })
            }, (city: CityPreset) => city.label)
          }
          .width('100%')

          Row({ space: 8 }) {
            Button(this.busy ? '排盘中…' : '在线排盘')
              .enabled(!this.busy)
              .fontSize(13)
              .onClick(() => {
                this.onChart();
              })
            Button('示例盘')
              .fontSize(12)
              .backgroundColor('#6c7a89')
              .onClick(() => {
                this.loadSample();
              })
            Button(this.showHistory ? '收起历史' : '历史记录')
              .fontSize(12)
              .backgroundColor('#4b6584')
              .onClick(() => {
                this.onToggleHistory();
              })
          }
          .width('100%')
        }
        .width('100%')
        .padding(10)
        .borderRadius(8)
        .backgroundColor('#ffffff')
        .border({ width: 1, color: '#e5e9ef' })

        Text(this.status)
          .fontSize(12)
          .fontColor(this.status.indexOf('失败') >= 0 ? '#c0392b' : '#555555')
          .width('100%')

        // ── 历史记录抽屉（按需展开） ──
        if (this.showHistory) {
          Column({ space: 6 }) {
            Text('近期排盘记录（点击切换并分析）')
              .fontSize(13)
              .fontWeight(FontWeight.Medium)
              .width('100%')
            if (this.historyBusy) {
              Text('加载中…').fontSize(12).fontColor('#888888')
            } else if (this.historyError.length > 0) {
              Text(this.historyError).fontSize(12).fontColor('#c0392b')
            } else if (this.historyItems.length === 0) {
              Text('暂无已保存的排盘记录').fontSize(12).fontColor('#888888')
            } else {
              ForEach(this.historyItems, (item: ChartSummaryItem) => {
                Row() {
                  Column({ space: 2 }) {
                    Text((item.name !== null && item.name.length > 0 ? item.name : '未命名') +
                      ' · ' + item.birth.year + '-' + item.birth.month + '-' + item.birth.day)
                      .fontSize(12)
                      .fontWeight(FontWeight.Medium)
                    Text('命宫' + BRANCH_NAMES[item.mingGongBranch] + ' · ' + item.wuxingJuName)
                      .fontSize(11)
                      .fontColor('#666666')
                  }
                  .alignItems(HorizontalAlign.Start)
                  Blank()
                  Text('载入')
                    .fontSize(11)
                    .fontColor('#1f4e79')
                }
                .width('100%')
                .padding(8)
                .borderRadius(6)
                .backgroundColor('#f7f9fc')
                .onClick(() => {
                  this.onLoadHistoryChart(item.id);
                })
              }, (item: ChartSummaryItem) => item.id)
            }
          }
          .width('100%')
          .padding(10)
          .borderRadius(8)
          .backgroundColor('#ffffff')
          .border({ width: 1, color: '#d8dde3' })
        }

        // ── 命盘基础摘要 ──
        Column({ space: 4 }) {
          Text(this.chartSummary())
            .fontSize(13)
            .fontWeight(FontWeight.Medium)
            .width('100%')
          if (this.lunarSummary().length > 0) {
            Text(this.lunarSummary())
              .fontSize(12)
              .fontColor('#444444')
              .width('100%')
          }
          Text('命宫 ' + BRANCH_NAMES[this.chart.mingGongBranch] + '　身宫 ' +
            BRANCH_NAMES[this.chart.shenGongBranch] + '　' + this.chart.wuxingJuName +
            (this.chart.mingZhu !== undefined ? '　命主 ' + this.chart.mingZhu : '') +
            (this.chart.shenZhu !== undefined ? '　身主 ' + this.chart.shenZhu : ''))
            .fontSize(12)
            .fontColor('#1f4e79')
            .width('100%')
          Text(this.daXianSummary())
            .fontSize(12)
            .fontColor('#555555')
            .width('100%')
          Text(this.metaSummary())
            .fontSize(11)
            .fontColor('#777777')
            .width('100%')
        }
        .width('100%')
        .padding(10)
        .borderRadius(8)
        .backgroundColor('#edf2f7')

        ForEach(this.warnings, (warning: string) => {
          Text('· ' + warning)
            .fontSize(11)
            .fontColor('#a86b00')
            .width('100%')
        }, (warning: string) => warning)

        // ── 排盘后客观规则分析（四化与命中格局） ──
        Column({ space: 6 }) {
          Text('盘面规则分析（确定性依据）')
            .fontSize(14)
            .fontWeight(FontWeight.Bold)
            .width('100%')
          Text('生年四化：' + this.siHuaSummary())
            .fontSize(12)
            .fontColor('#b03a2e')
            .width('100%')

          if (this.analysis.patterns.length === 0) {
            Text('未命中已收录的特殊格局，以三方四正星曜组合为准。')
              .fontSize(12)
              .fontColor('#666666')
              .width('100%')
          } else {
            Text('命中格局（点击可展开成立条件与古籍出处）：')
              .fontSize(12)
              .fontColor('#444444')
              .width('100%')
            Flex({ wrap: FlexWrap.Wrap }) {
              ForEach(this.analysis.patterns, (pattern: PatternData) => {
                Text(pattern.name + ' · ' + this.levelLabel(pattern.level))
                  .fontSize(11)
                  .fontColor(this.patternColor(pattern.level))
                  .backgroundColor(this.expandedPatternName === pattern.name ? '#dce8f5' : '#f4f6f8')
                  .padding({ left: 8, right: 8, top: 4, bottom: 4 })
                  .borderRadius(6)
                  .margin({ right: 6, top: 4 })
                  .onClick(() => {
                    this.expandedPatternName =
                      this.expandedPatternName === pattern.name ? '' : pattern.name;
                  })
              }, (pattern: PatternData) => pattern.name)
            }
            .width('100%')

            if (this.expandedPatternName.length > 0) {
              Text(this.selectedPatternDetail())
                .fontSize(11)
                .fontColor('#333333')
                .width('100%')
                .padding(8)
                .borderRadius(6)
                .backgroundColor('#f8fafc')
                .border({ width: 1, color: '#e1e6eb' })
            }
          }
        }
        .width('100%')
        .padding(10)
        .borderRadius(8)
        .backgroundColor('#ffffff')
        .border({ width: 1, color: '#e5e9ef' })

        // ── 十二宫展示（点击查看单宫详情） ──
        Text('十二宫分布（点击宫位查看详情）')
          .fontSize(14)
          .fontWeight(FontWeight.Bold)
          .width('100%')

        Flex({ wrap: FlexWrap.Wrap, justifyContent: FlexAlign.SpaceBetween }) {
          ForEach(this.sortedPalaces(), (palace: PalaceData) => {
            Column() {
              PalaceCard({
                palace: palace,
                isMing: palace.branch === this.chart.mingGongBranch,
                isShen: palace.branch === this.chart.shenGongBranch,
                isDaXian: this.isCurrentDaXianPalace(palace.branch),
                isSelected: palace.branch === this.selectedPalaceBranch
              })
            }
            .width('48.5%')
            .margin({ top: 6 })
            .onClick(() => {
              this.selectedPalaceBranch = palace.branch;
            })
          }, (palace: PalaceData) => palace.branch.toString())
        }
        .width('100%')

        // ── 选中宫位详情卡 ──
        Text(this.selectedPalaceDetail())
          .fontSize(12)
          .fontColor('#333333')
          .width('100%')
          .padding(10)
          .borderRadius(8)
          .backgroundColor('#ffffff')
          .border({ width: 1, color: '#cbd5e1' })

        // ── 大模型智能分析区 ──
        Column({ space: 8 }) {
          Text('大模型智能分析')
            .fontSize(15)
            .fontWeight(FontWeight.Bold)
            .width('100%')

          Row({ space: 8 }) {
            Text('分析维度').fontSize(12).width(56)
            Select(this.topicOptions)
              .selected(this.topicIndex)
              .value(TOPIC_LABELS[this.topicIndex])
              .font({ size: 12 })
              .layoutWeight(1)
              .onSelect((index: number) => {
                this.topicIndex = index;
              })
          }
          .width('100%')

          Row({ space: 8 }) {
            Text('流年年份').fontSize(12).width(56)
            TextInput({ text: this.targetYear, placeholder: '可选，如 2026（留空按当前）' })
              .layoutWeight(1)
              .fontSize(12)
              .type(InputType.Number)
              .onChange((value: string) => {
                this.targetYear = value.trim();
              })
          }
          .width('100%')

          Row({ space: 8 }) {
            Text('关注问题').fontSize(12).width(56)
            TextInput({ text: this.question, placeholder: '可选：如近期工作方向或注意事项' })
              .layoutWeight(1)
              .fontSize(12)
              .maxLength(200)
              .onChange((value: string) => {
                this.question = value;
              })
          }
          .width('100%')

          Row({ space: 10 }) {
            Button(this.interpretBusy ? '大模型分析中…' : '开始分析')
              .enabled(!this.interpretBusy)
              .fontSize(13)
              .onClick(() => {
                this.onInterpret(false);
              })
            Button('刷新重算')
              .enabled(!this.interpretBusy)
              .fontSize(12)
              .backgroundColor('#5c6bc0')
              .onClick(() => {
                this.onInterpret(true);
              })
          }
          .width('100%')

          if (this.interpretStatus.length > 0) {
            Text(this.interpretStatus)
              .fontSize(11)
              .fontColor(this.interpretStatus.indexOf('失败') >= 0 ? '#c0392b' : '#666666')
              .width('100%')
          }

          if (this.interpretBasis !== null) {
            Text(this.basisSummary(this.interpretBasis))
              .fontSize(11)
              .fontColor('#1f4e79')
              .width('100%')
              .padding(8)
              .borderRadius(6)
              .backgroundColor('#eef4fb')
          }

          if (this.interpretText.length > 0) {
            Text(this.interpretText)
              .fontSize(13)
              .lineHeight(20)
              .width('100%')
              .padding(10)
              .borderRadius(8)
              .backgroundColor('#ffffff')
              .border({ width: 1, color: '#d8dde3' })
          }
        }
        .width('100%')
        .padding(10)
        .borderRadius(8)
        .backgroundColor('#ffffff')
        .border({ width: 1, color: '#d8dde3' })

        Text('免责声明：本应用仅作传统术数文化科普与算法演示工具，所有排盘及模型解读仅供文化参考，不构成医疗、投资、婚恋或求职决策依据。')
          .fontSize(10)
          .fontColor('#999999')
          .width('100%')
          .padding({ top: 4, bottom: 16 })
      }
      .padding(14)
      .width('100%')
      .alignItems(HorizontalAlign.Start)
    }
    .width('100%')
    .height('100%')
    .backgroundColor('#f7f8fa')
  }

  private sortedPalaces(): PalaceData[] {
    const copy: PalaceData[] = [];
    for (let i = 0; i < this.chart.palaces.length; i++) {
      copy.push(this.chart.palaces[i]);
    }
    copy.sort((a: PalaceData, b: PalaceData) => a.branch - b.branch);
    return copy;
  }

  private isCurrentDaXianPalace(branch: number): boolean {
    if (this.analysis.currentDaXian !== null) {
      return this.analysis.currentDaXian.palaceBranch === branch;
    }
    return false;
  }

  private chartSummary(): string {
    const birth = this.chart.birthInfo;
    const genderText: string = this.chart.yinYangGender !== undefined && this.chart.yinYangGender.length > 0
      ? this.chart.yinYangGender
      : (birth.gender === 'male' ? '男' : '女');
    return '公历 ' + birth.year + '-' + birth.month + '-' + birth.day + ' ' +
      BRANCH_NAMES[birth.hour] + '时（索引 ' + birth.hour + '） · ' + genderText;
  }

  private lunarSummary(): string {
    if (this.chart.lunarInfo === undefined) {
      return '';
    }
    const l = this.chart.lunarInfo;
    const leap: string = l.isLeapMonth ? '闰' : '';
    const pillars: string = l.fourPillars !== undefined && l.fourPillars.length > 0
      ? '　四柱：' + l.fourPillars.join(' ')
      : '';
    return '农历 ' + l.lunarYear + '年' + leap + l.lunarMonth + '月' + l.lunarDay + '日' + pillars;
  }

  private daXianSummary(): string {
    const ageText: string = '参考虚岁 ' + this.analysis.currentAge.toString() + ' 岁';
    if (this.analysis.currentDaXian !== null) {
      const dx = this.analysis.currentDaXian;
      const pName: string = dx.palaceName !== undefined ? dx.palaceName + ' / ' : '';
      return ageText + ' · 当前大限：' + dx.startAge + '–' + dx.endAge + '岁（' +
        pName + BRANCH_NAMES[dx.palaceBranch] + '宫）';
    }
    return ageText + ' · 当前处于童限或大限区间外';
  }

  private metaSummary(): string {
    const correction: string = this.meta.trueSolarUsed
      ? '真太阳时已校正（经度修正 ' + this.meta.longitudeCorrectionMinutes.toFixed(1) + ' 分）'
      : '未做真太阳时校正';
    const timeNote: string = this.meta.unknownTime ? '时辰不详' : '时辰已定';
    const dayNote: string = this.meta.dayOffset === 0 ? '' : '，排盘日偏移 ' + this.meta.dayOffset + ' 天';
    return correction + ' · ' + timeNote + dayNote;
  }

  private siHuaSummary(): string {
    if (this.analysis.siHua.length === 0) {
      return '无';
    }
    const items: string[] = [];
    for (let i = 0; i < this.analysis.siHua.length; i++) {
      const s = this.analysis.siHua[i];
      items.push(s.palaceName + '·' + s.starName + '化' + s.siHua);
    }
    return items.join('、');
  }

  private levelLabel(level: string): string {
    if (level === 'excellent') {
      return '上格';
    }
    if (level === 'good') {
      return '吉格';
    }
    if (level === 'caution') {
      return '警示';
    }
    return '参考';
  }

  private patternColor(level: string): string {
    if (level === 'excellent') {
      return '#b8860b';
    }
    if (level === 'good') {
      return '#1f4e79';
    }
    if (level === 'caution') {
      return '#c0392b';
    }
    return '#555555';
  }

  private selectedPatternDetail(): string {
    for (let i = 0; i < this.analysis.patterns.length; i++) {
      const p = this.analysis.patterns[i];
      if (p.name === this.expandedPatternName) {
        const lines: string[] = [p.name + '（' + this.levelLabel(p.level) + '）：' + p.description];
        if (p.conditions !== undefined) {
          lines.push('必须条件：' + p.conditions.required.join('；'));
          if (p.conditions.bonus !== undefined && p.conditions.bonus.length > 0) {
            lines.push('加分项：' + p.conditions.bonus.join('；'));
          }
          if (p.conditions.breaking !== undefined && p.conditions.breaking.length > 0) {
            lines.push('破格警示：' + p.conditions.breaking.join('；'));
          }
        }
        if (p.source !== undefined && p.source.length > 0) {
          lines.push('古籍出处：' + p.source);
        }
        return lines.join('\n');
      }
    }
    return '';
  }

  private selectedPalaceDetail(): string {
    for (let i = 0; i < this.chart.palaces.length; i++) {
      const p = this.chart.palaces[i];
      if (p.branch === this.selectedPalaceBranch) {
        const stem: string = p.stem !== undefined && p.stem >= 0 && p.stem < STEM_NAMES.length
          ? STEM_NAMES[p.stem]
          : '';
        const head: string = '【' + stem + BRANCH_NAMES[p.branch] + '宫 · ' + p.name + '】' +
          (p.daXianAge !== undefined && p.daXianAge.length === 2
            ? '  大限 ' + p.daXianAge[0] + '–' + p.daXianAge[1] + ' 岁'
            : '');
        const starTexts: string[] = [];
        for (let j = 0; j < p.stars.length; j++) {
          const s = p.stars[j];
          let t = s.name;
          if (s.brightnessRaw !== undefined && s.brightnessRaw.length > 0) {
            t += '(' + s.brightnessRaw + ')';
          }
          if (s.siHua !== undefined && s.siHua.length > 0) {
            t += '[化' + s.siHua + ']';
          }
          starTexts.push(t);
        }
        const borrow: string = p.isEmpty && p.borrowedStars !== undefined && p.borrowedStars.length > 0
          ? '\n空宫借对宫「' + (p.borrowedFromName ?? '') + '」主星：' + p.borrowedStars.join('、')
          : '';
        return head + '\n星曜：' + (starTexts.length > 0 ? starTexts.join('、') : '无星') + borrow;
      }
    }
    return '点击上方任意宫位查看星曜与大限详情';
  }

  private basisSummary(basis: InterpretBasis): string {
    const pats: string[] = [];
    for (let i = 0; i < basis.patterns.length; i++) {
      pats.push(basis.patterns[i].name);
    }
    const yearInfo: string = basis.targetYear !== null
      ? ' ｜ 目标流年 ' + basis.targetYear + '（' + (basis.targetYearGanZhi ?? '') + '）'
      : '';
    return '分析依据：命宫' + basis.mingPalace + ' · ' + basis.wuxingJu +
      ' ｜ 运限：' + basis.daXianText + yearInfo +
      '\n引用格局：' + (pats.length > 0 ? pats.join('、') : '无特殊格局（按三方四正推演）');
  }

  private loadSample(): void {
    this.chart = SAMPLE_CHART;
    this.meta = SAMPLE_META;
    this.analysis = SAMPLE_ANALYSIS;
    this.warnings = SAMPLE_META.warnings;
    this.selectedPalaceBranch = SAMPLE_CHART.mingGongBranch;
    this.expandedPatternName = '';
    this.status = '已载入本地示例盘（无需联网）。';
    this.interpretText = '';
    this.interpretBasis = null;
    this.interpretStatus = '';
  }

  private async onCheckHealth(): Promise<void> {
    this.serverStatus = '检测服务中…';
    try {
      const h = await ChartApi.healthz(this.serverUrl);
      const llmDesc: string = h.llmReady ? '已就绪 (' + h.model + ')' : '未配 Key，当前 mock 模拟模式';
      this.serverStatus = '服务正常 · 存储=' + h.repo + ' · 大模型：' + llmDesc;
    } catch (error) {
      const err = error as Error;
      this.serverStatus = '检测失败：' + (err.message !== undefined ? err.message : '未知错误');
    }
  }

  private async onToggleHistory(): Promise<void> {
    this.showHistory = !this.showHistory;
    if (!this.showHistory) {
      return;
    }
    this.historyBusy = true;
    this.historyError = '';
    try {
      const res = await ChartApi.listCharts(this.serverUrl, 10);
      this.historyItems = res.items;
    } catch (error) {
      const err = error as Error;
      this.historyError = err.message !== undefined ? err.message : '加载失败';
    } finally {
      this.historyBusy = false;
    }
  }

  private async onLoadHistoryChart(id: string): Promise<void> {
    this.busy = true;
    this.status = '正在载入历史命盘…';
    try {
      const detail = await ChartApi.getChartDetail(this.serverUrl, id);
      this.chart = detail.chart;
      if (detail.analysis !== undefined) {
        this.analysis = detail.analysis;
      }
      this.warnings = [];
      this.selectedPalaceBranch = detail.chart.mingGongBranch;
      this.expandedPatternName = '';
      this.showHistory = false;
      this.interpretText = '';
      this.interpretBasis = null;
      this.interpretStatus = '';
      this.status = '已载入历史记录：' + (detail.name !== null ? detail.name : id);
    } catch (error) {
      const err = error as Error;
      this.status = '载入历史失败：' + (err.message !== undefined ? err.message : '未知错误');
    } finally {
      this.busy = false;
    }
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
      if (response.analysis !== undefined) {
        this.analysis = response.analysis;
      }
      this.warnings = response.meta.warnings;
      this.selectedPalaceBranch = response.chart.mingGongBranch;
      this.expandedPatternName = '';
      this.status = response.chartId === null
        ? '排盘完成（未保存）'
        : '排盘完成，已落库并完成规则格局分析';
      this.interpretText = '';
      this.interpretBasis = null;
      this.interpretStatus = '';
    } catch (error) {
      const err = error as Error;
      this.status = '排盘失败：' + (err.message !== undefined ? err.message : '未知错误');
    } finally {
      this.busy = false;
    }
  }

  private async onInterpret(refresh: boolean): Promise<void> {
    if (this.interpretBusy) {
      return;
    }
    this.interpretBusy = true;
    this.interpretText = '';
    this.interpretBasis = null;
    this.interpretStatus = '大模型分析中…（真实模型通常需要 3–15 秒）';
    try {
      const parsedYear: number | undefined = this.targetYear.length > 0 && Number.isInteger(Number(this.targetYear))
        ? Number(this.targetYear)
        : undefined;
      const response = await ChartApi.interpret(
        this.serverUrl,
        this.chart,
        TOPIC_KEYS[this.topicIndex],
        parsedYear,
        this.question,
        refresh
      );
      this.interpretText = response.text;
      this.interpretBasis = response.basis !== undefined ? response.basis : null;
      const usageText: string = response.usage !== null &&
        response.usage.promptTokens !== undefined &&
        response.usage.completionTokens !== undefined
        ? ' · Tokens ' + response.usage.promptTokens + '+' + response.usage.completionTokens
        : '';
      this.interpretStatus = (response.cached ? '来自缓存' : '新生成') + ' · ' + response.label +
        ' · 模型 ' + response.model + usageText;
    } catch (error) {
      const err = error as Error;
      this.interpretStatus = '分析失败：' + (err.message !== undefined ? err.message : '未知错误');
    } finally {
      this.interpretBusy = false;
    }
  }
}
