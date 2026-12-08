import { useEffect, useState } from 'react';
import { History, RefreshCw, Trash2 } from 'lucide-react';
import { chartApi } from '../api/client';
import { BRANCHES } from '../data/presets';
import type { ChartSummary } from '../types/chart';

interface HistoryPanelProps {
  activeChartId: string | null;
  onLoadChart: (id: string) => Promise<void>;
}

export function HistoryPanel({ activeChartId, onLoadChart }: HistoryPanelProps) {
  const [items, setItems] = useState<ChartSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchList = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await chartApi.listCharts(30, 0);
      setItems(res.items);
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取历史记录失败');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchList();
  }, []);

  const handleDelete = async (id: string) => {
    try {
      await chartApi.deleteChart(id);
      setItems((prev) => prev.filter((x) => x.id !== id));
    } catch (err) {
      setError(err instanceof Error ? err.message : '删除失败');
    }
  };

  return (
    <section className="panel">
      <div className="panel-header">
        <div className="panel-title">
          <History size={18} />
          <h2>我的排盘历史（按当前用户 ID 隔离）</h2>
        </div>
        <button type="button" className="btn-ghost" onClick={fetchList} disabled={loading}>
          <RefreshCw size={15} className={loading ? 'spin' : ''} />
          <span>刷新列表</span>
        </button>
      </div>

      {error && <div className="alert error">{error}</div>}

      {items.length === 0 ? (
        <div className="empty-state">
          {loading ? '正在加载历史记录...' : '当前用户暂无已保存的排盘记录，可在「排盘与解读」页面生成并保存。'}
        </div>
      ) : (
        <div className="history-grid">
          {items.map((item) => {
            const isCurrent = item.id === activeChartId;
            return (
              <div key={item.id} className={`history-card ${isCurrent ? 'active' : ''}`}>
                <div className="history-card-body" onClick={() => void onLoadChart(item.id)}>
                  <div className="history-card-title">
                    <strong>{item.name || '未命名命盘'}</strong>
                    <span className="panel-tag">{item.wuxingJuName}</span>
                  </div>
                  <div className="history-card-meta">
                    {item.birth.year}-{String(item.birth.month).padStart(2, '0')}-
                    {String(item.birth.day).padStart(2, '0')}{' '}
                    {item.birth.unknownTime
                      ? '时辰不详'
                      : `${String(item.birth.clockHour ?? 0).padStart(2, '0')}:${String(item.birth.clockMinute ?? 0).padStart(2, '0')}`}
                    {' · '}
                    {item.birth.gender === 'male' ? '男' : '女'}
                    {item.birth.city ? ` · ${item.birth.city}` : ''}
                  </div>
                  <div className="history-card-sub">
                    命宫：{BRANCHES[item.mingGongBranch]}宫 · 保存于 {new Date(item.createdAt).toLocaleString()}
                  </div>
                </div>

                <div className="history-card-actions">
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => void onLoadChart(item.id)}
                  >
                    载入查看
                  </button>
                  <button
                    type="button"
                    className="icon-danger-btn"
                    title="删除该命盘"
                    onClick={() => void handleDelete(item.id)}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
