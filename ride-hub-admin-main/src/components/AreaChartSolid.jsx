import { createSignal, createMemo, For, Show } from 'solid-js';
import { t } from '../services/i18n';

const AreaChartSolid = (props) => {
  const [hoverIndex, setHoverIndex] = createSignal(null);

  const formatDay = (dayStr) => {
    if (!dayStr) return '';
    const map = {
      Mon: t('dayMon'),
      Tue: t('dayTue'),
      Wed: t('dayWed'),
      Thu: t('dayThu'),
      Fri: t('dayFri'),
      Sat: t('daySat'),
      Sun: t('daySun'),
    };
    return map[dayStr] || dayStr;
  };

  const chartData = createMemo(() => {
    return Array.isArray(props.data) && props.data.length > 0 ? props.data : [
      { date: 'Mon', count: 0 },
      { date: 'Tue', count: 0 },
      { date: 'Wed', count: 0 },
      { date: 'Thu', count: 0 },
      { date: 'Fri', count: 0 },
      { date: 'Sat', count: 0 },
      { date: 'Sun', count: 0 },
    ];
  });

  const width = 600;
  const height = 240;
  const paddingLeft = 35;
  const paddingRight = 20;
  const paddingTop = 20;
  const paddingBottom = 30;

  const chartWidth = width - paddingLeft - paddingRight;
  const chartHeight = height - paddingTop - paddingBottom;

  const maxVal = createMemo(() => {
    const max = Math.max(...chartData().map((d) => d.count || 0), 5);
    return Math.ceil(max * 1.2);
  });

  const points = createMemo(() => {
    const data = chartData();
    const count = data.length;
    const max = maxVal();

    return data.map((d, i) => {
      const x = paddingLeft + (count > 1 ? (i / (count - 1)) * chartWidth : chartWidth / 2);
      const y = paddingTop + chartHeight - (max > 0 ? (d.count / max) * chartHeight : 0);
      return { x, y, data: d };
    });
  });

  // Calculate smooth SVG curve path (cubic bezier)
  const linePath = createMemo(() => {
    const pts = points();
    if (pts.length === 0) return '';
    if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;

    let path = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i === 0 ? 0 : i - 1];
      const p1 = pts[i];
      const p2 = pts[i + 1];
      const p3 = pts[i + 2 < pts.length ? i + 2 : i + 1];

      const cp1x = p1.x + (p2.x - p0.x) / 6;
      const cp1y = p1.y + (p2.y - p0.y) / 6;
      const cp2x = p2.x - (p3.x - p1.x) / 6;
      const cp2y = p2.y - (p3.y - p1.y) / 6;

      path += ` C ${cp1x} ${cp1y}, ${cp2x} ${cp2y}, ${p2.x} ${p2.y}`;
    }
    return path;
  });

  const areaPath = createMemo(() => {
    const lp = linePath();
    const pts = points();
    if (!lp || pts.length === 0) return '';
    const bottomY = paddingTop + chartHeight;
    const lastX = pts[pts.length - 1].x;
    const firstX = pts[0].x;
    return `${lp} L ${lastX} ${bottomY} L ${firstX} ${bottomY} Z`;
  });

  const yTicks = createMemo(() => {
    const max = maxVal();
    return [0, Math.round(max * 0.33), Math.round(max * 0.66), max];
  });

  return (
    <div class="relative w-full h-full select-none" onMouseLeave={() => setHoverIndex(null)}>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        class="w-full h-full overflow-visible"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="roseGradient" x1="0" y1="0" x2="0" y2="1">
            <stop offset="5%" stop-color="#f43f5e" stop-opacity="0.38" />
            <stop offset="95%" stop-color="#f43f5e" stop-opacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal grid lines */}
        <For each={yTicks()}>
          {(tick) => {
            const y = paddingTop + chartHeight - (maxVal() > 0 ? (tick / maxVal()) * chartHeight : 0);
            return (
              <g>
                <line
                  x1={paddingLeft}
                  y1={y}
                  x2={width - paddingRight}
                  y2={y}
                  stroke="#F1F5F9"
                  stroke-dasharray="4 4"
                  stroke-width="1.2"
                />
                <text
                  x={paddingLeft - 8}
                  y={y + 4}
                  fill="#94A3B8"
                  font-size="11"
                  text-anchor="end"
                  font-weight="500"
                >
                  {tick}
                </text>
              </g>
            );
          }}
        </For>

        {/* Area fill */}
        <path d={areaPath()} fill="url(#roseGradient)" />

        {/* Line stroke */}
        <path
          d={linePath()}
          fill="none"
          stroke="#f43f5e"
          stroke-width="3"
          stroke-linecap="round"
          stroke-linejoin="round"
        />

        {/* Interactive points & hover line */}
        <For each={points()}>
          {(pt, i) => {
            const isHovered = () => hoverIndex() === i();
            return (
              <g
                class="cursor-pointer"
                onMouseEnter={() => setHoverIndex(i())}
              >
                <Show when={isHovered()}>
                  <line
                    x1={pt.x}
                    y1={paddingTop}
                    x2={pt.x}
                    y2={paddingTop + chartHeight}
                    stroke="#f43f5e"
                    stroke-width="1.5"
                    stroke-dasharray="3 3"
                    opacity="0.7"
                  />
                </Show>

                {/* Outer invisible target for easier mouse hover */}
                <circle cx={pt.x} cy={pt.y} r="14" fill="transparent" />

                {/* Visible dot */}
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isHovered() ? '6' : '3.5'}
                  fill="#FFFFFF"
                  stroke="#f43f5e"
                  stroke-width="2.5"
                  class="transition-all duration-150 shadow-md"
                />

                {/* X axis tick label */}
                <text
                  x={pt.x}
                  y={height - 8}
                  fill={isHovered() ? '#f43f5e' : '#94A3B8'}
                  font-size="11"
                  font-weight={isHovered() ? '700' : '500'}
                  text-anchor="middle"
                >
                  {formatDay(pt.data.date)}
                </text>
              </g>
            );
          }}
        </For>
      </svg>

      {/* Floating Tooltip */}
      <Show when={hoverIndex() !== null && points()[hoverIndex()]}>
        {(() => {
          const pt = points()[hoverIndex()];
          const leftPercent = (pt.x / width) * 100;
          return (
            <div
              class="absolute pointer-events-none transform -translate-x-1/2 -translate-y-full mb-3 px-3.5 py-2 rounded-2xl bg-white/95 backdrop-blur-md border border-slate-200/80 shadow-xl shadow-slate-900/10 text-xs z-30 transition-all duration-100"
              style={{
                left: `${leftPercent}%`,
                top: `${(pt.y / height) * 100 - 5}%`,
              }}
            >
              <p class="font-extrabold text-rose-600">{formatDay(pt.data.date)}</p>
              <p class="text-slate-800 font-black text-sm">
                {pt.data.count} <span class="text-[10px] font-semibold text-slate-500">{t('signups')}</span>
              </p>
            </div>
          );
        })()}
      </Show>
    </div>
  );
};

export default AreaChartSolid;
