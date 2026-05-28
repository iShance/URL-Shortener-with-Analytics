import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { getAnalytics, getLink, SHORT_DOMAIN, type AnalyticsData, type Link as LinkType } from '../lib/api';
import { ArrowLeft, MousePointerClick, Globe, Monitor, Chrome, ExternalLink } from 'lucide-react';
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, PieChart, Pie, Cell, Legend,
} from 'recharts';

const COLORS = ['#6366f1', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#f97316'];

export default function AnalyticsPage() {
  const { linkId } = useParams<{ linkId: string }>();
  const [link, setLink] = useState<LinkType | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!linkId) return;
    const fetch = async () => {
      setLoading(true);
      setError('');
      try {
        const [linkData, analyticsData] = await Promise.all([
          getLink(linkId),
          getAnalytics(linkId),
        ]);
        setLink(linkData);
        setData(analyticsData);
      } catch {
        setError('Failed to load analytics');
      } finally {
        setLoading(false);
      }
    };
    fetch();
  }, [linkId]);

  if (loading) return <AnalyticsSkeleton />;
  if (error) return <ErrorState message={error} />;
  if (!link || !data) return <ErrorState message="Link not found" />;

  return (
    <div>
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 mb-4">
        <ArrowLeft size={16} />
        Back to Links
      </Link>

      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6">
        <p className="text-xs text-gray-400 uppercase tracking-wider">Short URL</p>
        <p className="text-indigo-600 font-medium text-lg">{SHORT_DOMAIN}/{link.id}</p>
        <a href={link.original} target="_blank" rel="noopener noreferrer" className="text-sm text-gray-500 hover:text-gray-700 flex items-center gap-1 mt-1">
          {link.original}
          <ExternalLink size={12} />
        </a>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatCard label="Total Clicks" value={data.total} icon={<MousePointerClick size={20} />} />
        <StatCard label="Countries" value={data.byCountry.length} icon={<Globe size={20} />} />
        <StatCard label="Devices" value={data.byDevice.reduce((a, b) => a + b.total, 0)} icon={<Monitor size={20} />} />
        <StatCard label="Browsers" value={data.byBrowser.length} icon={<Chrome size={20} />} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <ChartCard title="Clicks Over Time">
          {data.byDate.length === 0 ? (
            <EmptyChart label="No clicks recorded yet" />
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <LineChart data={data.byDate}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Line type="monotone" dataKey="total" stroke="#6366f1" strokeWidth={2} dot={false} />
              </LineChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="By Country">
          {data.byCountry.length === 0 ? (
            <EmptyChart label="No country data" />
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={data.byCountry} dataKey="total" nameKey="country" cx="50%" cy="50%" outerRadius={80} label={({ country, total }) => `${country}: ${total}`}>
                  {data.byCountry.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                </Pie>
                <Tooltip />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="By Device">
          {data.byDevice.length === 0 ? (
            <EmptyChart label="No device data" />
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={data.byDevice}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="device" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="total" fill="#6366f1" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>

        <ChartCard title="By Browser">
          {data.byBrowser.length === 0 ? (
            <EmptyChart label="No browser data" />
          ) : (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={data.byBrowser}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="browser" />
                <YAxis allowDecimals={false} />
                <Tooltip />
                <Bar dataKey="total" fill="#8b5cf6" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </ChartCard>
      </div>

      {data.byReferrer.length > 0 && (
        <ChartCard title="Top Referrers" className="mb-6">
          <div className="space-y-2">
            {data.byReferrer.slice(0, 10).map((r) => (
              <div key={r.referrer} className="flex items-center gap-2">
                <span className="text-sm text-gray-600 flex-1 truncate">{r.referrer || 'Direct'}</span>
                <div className="h-2 bg-indigo-100 rounded-full flex-1 max-w-xs">
                  <div className="h-2 bg-indigo-600 rounded-full" style={{ width: `${(r.total / Math.max(...data.byReferrer.map((x) => x.total))) * 100}%` }} />
                </div>
                <span className="text-sm text-gray-500 w-8 text-right tabular-nums">{r.total}</span>
              </div>
            ))}
          </div>
        </ChartCard>
      )}

      <ChartCard title="Recent Clicks">
        {data.clicks.length === 0 ? (
          <EmptyChart label="No clicks yet" />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-gray-500 border-b">
                  <th className="pb-2 pr-4">Country</th>
                  <th className="pb-2 pr-4">City</th>
                  <th className="pb-2 pr-4">Device</th>
                  <th className="pb-2 pr-4">Browser</th>
                  <th className="pb-2">Date</th>
                </tr>
              </thead>
              <tbody>
                {data.clicks.slice(0, 50).map((click) => (
                  <tr key={click.id} className="border-b border-gray-100 hover:bg-gray-50">
                    <td className="py-2 pr-4">{click.country || '-'}</td>
                    <td className="py-2 pr-4">{click.city || '-'}</td>
                    <td className="py-2 pr-4">{click.device || '-'}</td>
                    <td className="py-2 pr-4">{click.browser || '-'}</td>
                    <td className="py-2 whitespace-nowrap">{new Date(click.clicked_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </ChartCard>
    </div>
  );
}

function EmptyChart({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center h-[250px] text-gray-400 text-sm">
      {label}
    </div>
  );
}

function StatCard({ label, value, icon }: { label: string; value: number | string; icon?: React.ReactNode }) {
  return (
    <div className="bg-white border border-gray-200 rounded-lg p-4">
      <div className="flex items-center gap-2 text-gray-500 text-sm mb-1">{icon}{label}</div>
      <p className="text-2xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

function ChartCard({ title, children, className = '' }: { title: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`bg-white border border-gray-200 rounded-lg p-4 ${className}`}>
      <h3 className="text-sm font-medium text-gray-700 mb-4">{title}</h3>
      {children}
    </div>
  );
}

function AnalyticsSkeleton() {
  return (
    <div>
      <div className="h-4 w-24 bg-gray-200 rounded animate-pulse-skeleton mb-4" />
      <div className="bg-white border border-gray-200 rounded-lg p-4 mb-6 space-y-2">
        <div className="h-3 w-16 bg-gray-200 rounded animate-pulse-skeleton" />
        <div className="h-5 w-48 bg-gray-200 rounded animate-pulse-skeleton" />
      </div>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white border border-gray-200 rounded-lg p-4 space-y-2">
            <div className="h-3 w-20 bg-gray-200 rounded animate-pulse-skeleton" />
            <div className="h-7 w-12 bg-gray-200 rounded animate-pulse-skeleton" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white border border-gray-200 rounded-lg p-4">
            <div className="h-4 w-32 bg-gray-200 rounded animate-pulse-skeleton mb-4" />
            <div className="h-[250px] bg-gray-100 rounded animate-pulse-skeleton" />
          </div>
        ))}
      </div>
    </div>
  );
}

function ErrorState({ message }: { message: string }) {
  return (
    <div className="text-center py-16">
      <p className="text-gray-500 mb-4">{message}</p>
      <Link to="/" className="text-indigo-600 hover:underline text-sm">
        Back to Links
      </Link>
    </div>
  );
}
