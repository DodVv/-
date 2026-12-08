import { Activity, BookOpen, Coins, Compass, History, RefreshCw, Sparkles, UserCheck } from 'lucide-react';
import type { HealthStatus } from '../types/chart';

export type ActiveTab = 'chart' | 'divine' | 'guide' | 'history';

interface HeaderBarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  health: HealthStatus | null;
  healthError: string | null;
  onRefreshHealth: () => void;
  userId: string;
  onChangeUserId: (nextId: string) => void;
}

export function HeaderBar({
  activeTab,
  onSelectTab,
  health,
  healthError,
  onRefreshHealth,
  userId,
  onChangeUserId,
}: HeaderBarProps) {
  const handleEditUser = () => {
    const next = window.prompt('输入用于区分历史记录的演示用户标识（字母/数字/_/-，≤64 位）：', userId);
    if (next !== null && next.trim()) {
      onChangeUserId(next.trim());
    }
  };

  return (
    <header className="top-header">
      <div className="top-header-inner">
        <div className="brand-block">
          <div className="brand-badge" aria-hidden="true">
            <Compass size={20} />
          </div>
          <div>
            <div className="brand-title">每日一算</div>
            <div className="brand-subtitle">紫微斗数排盘 · 传统术数文化科普与算法演示</div>
          </div>
        </div>

        <nav className="nav-tabs" aria-label="主功能导航">
          <button
            type="button"
            className={`nav-tab ${activeTab === 'chart' ? 'active' : ''}`}
            onClick={() => onSelectTab('chart')}
          >
            <Sparkles size={16} />
            <span>紫微排盘</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'divine' ? 'active' : ''}`}
            onClick={() => onSelectTab('divine')}
          >
            <Coins size={16} />
            <span>六爻问卦</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'guide' ? 'active' : ''}`}
            onClick={() => onSelectTab('guide')}
          >
            <BookOpen size={16} />
            <span>行动引导</span>
          </button>
          <button
            type="button"
            className={`nav-tab ${activeTab === 'history' ? 'active' : ''}`}
            onClick={() => onSelectTab('history')}
          >
            <History size={16} />
            <span>历史记录</span>
          </button>
        </nav>

        <div className="header-status">
          <button
            type="button"
            className="chip-button"
            onClick={handleEditUser}
            title="点击切换当前用户 ID（用于历史记录隔离演示）"
          >
            <UserCheck size={14} />
            <span>{userId}</span>
          </button>

          <button
            type="button"
            className={`status-pill ${health ? (health.llmReady ? 'ok' : 'warn') : 'err'}`}
            onClick={onRefreshHealth}
            title={healthError ?? '点击刷新后端连接状态'}
          >
            <Activity size={14} />
            <span>
              {health
                ? `${health.repo} · ${health.llmReady ? health.model : `${health.llm}模式`}`
                : '后端未连接'}
            </span>
            <RefreshCw size={12} />
          </button>
        </div>
      </div>
    </header>
  );
}
