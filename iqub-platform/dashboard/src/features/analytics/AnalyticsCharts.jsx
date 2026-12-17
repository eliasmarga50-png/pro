import Card from '../../components/ui/Card';
import EmptyState from '../../components/ui/EmptyState';

export default function AnalyticsCharts({
  dailyVolumeSeries = [],
  kycBreakdown = [],
}) {
  const maxVolume = Math.max(
    1,
    ...dailyVolumeSeries.map((d) => Number(d.chapa || 0) + Number(d.telebirr || 0))
  );
  const totalKyc = Math.max(
    1,
    kycBreakdown.reduce((sum, item) => sum + Number(item.count || 0), 0)
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card
        title="Weekly Volume by Provider"
        subtitle="Chapa vs Telebirr (ETB)"
        className="lg:col-span-2"
      >
        {dailyVolumeSeries.length === 0 ? (
          <EmptyState
            title="No volume series"
            description="Volume trend data will appear once transactions settle."
          />
        ) : (
          <div>
            <div className="flex items-center gap-4 text-xs text-slate-600 mb-3">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-emerald-600 inline-block" />
                Chapa
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3 h-3 rounded-xs bg-sky-500 inline-block" />
                Telebirr
              </span>
            </div>

            <svg
              viewBox={`0 0 ${dailyVolumeSeries.length * 64} 180`}
              className="w-full h-48"
              role="img"
              aria-label="Weekly Chapa and Telebirr payment volume bar chart"
            >
              {dailyVolumeSeries.map((entry, idx) => {
                const chapaHeight = Math.round((entry.chapa / maxVolume) * 130);
                const telebirrHeight = Math.round((entry.telebirr / maxVolume) * 130);
                const xBase = idx * 64 + 12;

                return (
                  <g key={entry.day}>
                    <rect
                      x={xBase}
                      y={145 - chapaHeight}
                      width="18"
                      height={chapaHeight}
                      rx="3"
                      fill="#059669"
                    >
                      <title>{`${entry.day} Chapa: ${entry.chapa.toLocaleString()} ETB`}</title>
                    </rect>
                    <rect
                      x={xBase + 22}
                      y={145 - telebirrHeight}
                      width="18"
                      height={telebirrHeight}
                      rx="3"
                      fill="#0ea5e9"
                    >
                      <title>{`${entry.day} Telebirr: ${entry.telebirr.toLocaleString()} ETB`}</title>
                    </rect>
                    <text
                      x={xBase + 20}
                      y="168"
                      textAnchor="middle"
                      fontSize="11"
                      fill="#475569"
                    >
                      {entry.day}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </Card>

      <Card
        title="KYC Status Breakdown"
        subtitle="Distribution of identity reviews"
      >
        {kycBreakdown.length === 0 ? (
          <EmptyState
            title="No KYC data"
            description="No KYC breakdown records available."
          />
        ) : (
          <div className="space-y-4">
            {kycBreakdown.map((item) => {
              const pct = Math.round((item.count / totalKyc) * 100);
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between text-xs font-medium text-slate-700">
                    <span>{item.label}</span>
                    <span>
                      {item.count} ({pct}%)
                    </span>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: item.color,
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
