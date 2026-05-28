import { useState, useEffect } from 'react';
import { getLinks, createLink, deleteLink, SHORT_DOMAIN, type Link } from '../lib/api';
import { useToast } from '../components/Toast';
import ConfirmDialog from '../components/ConfirmDialog';
import { QRCodeSVG } from 'qrcode.react';
import { LinkIcon, Trash2, BarChart3, Copy, Check, Plus, X, AlertTriangle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

export default function Dashboard() {
  const [links, setLinks] = useState<Link[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const navigate = useNavigate();
  const { toast } = useToast();

  const fetchLinks = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await getLinks();
      setLinks(data);
    } catch {
      setError('Failed to load links');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLinks();
  }, []);

  const handleCreate = async (data: Parameters<typeof createLink>[0]) => {
    try {
      const result = await createLink(data);
      toast(`Created: ${SHORT_DOMAIN}/${result.id}`, 'success');
      setShowCreate(false);
      fetchLinks();
    } catch (err: any) {
      toast(err?.error || 'Failed to create link', 'error');
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await deleteLink(deleteTarget);
      toast('Link deleted', 'success');
      setDeleteTarget(null);
      fetchLinks();
    } catch {
      toast('Failed to delete link', 'error');
      setDeleteTarget(null);
    }
  };

  const copyToClipboard = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast('Copied to clipboard', 'info');
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      toast('Failed to copy', 'error');
    }
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Your Links</h1>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="flex items-center gap-1 px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 text-sm"
        >
          {showCreate ? <X size={16} /> : <Plus size={16} />}
          {showCreate ? 'Cancel' : 'Create Link'}
        </button>
      </div>

      {showCreate && <CreateLinkForm onSubmit={handleCreate} />}

      {loading && <SkeletonList />}

      {error && !loading && (
        <div className="flex items-center gap-2 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
          <AlertTriangle size={18} />
          {error}
          <button onClick={fetchLinks} className="ml-auto underline hover:no-underline">
            Retry
          </button>
        </div>
      )}

      {!loading && !error && links.length === 0 && (
        <div className="text-center py-16 text-gray-500">
          <LinkIcon size={56} className="mx-auto mb-4 opacity-30" />
          <p className="text-lg font-medium mb-1">No links yet</p>
          <p className="text-sm">Create your first short link to get started.</p>
        </div>
      )}

      {!loading && !error && links.length > 0 && (
        <div className="space-y-3">
          {links.map((link) => {
            const shortUrl = `https://${SHORT_DOMAIN}/${link.id}`;
            return (
              <div
                key={link.id}
                className="bg-white border border-gray-200 rounded-lg p-4 flex items-center gap-4 hover:border-indigo-200 transition-colors"
              >
                <div className="flex-shrink-0 hidden sm:block">
                  <QRCodeSVG value={shortUrl} size={48} level="L" />
                </div>
                <div className="flex-1 min-w-0">
                  <a
                    href={shortUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-indigo-600 font-medium hover:underline truncate block"
                  >
                    {shortUrl}
                  </a>
                  <p className="text-sm text-gray-500 truncate">{link.original}</p>
                  <p className="text-xs text-gray-400 mt-0.5">
                    {link.total_clicks} click{link.total_clicks !== 1 ? 's' : ''}
                    {link.expires_at &&
                      ` · Expires ${new Date(link.expires_at).toLocaleDateString()}`}
                    {!link.is_active && ` · Inactive`}
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={() => copyToClipboard(shortUrl, link.id)}
                    className="p-2 text-gray-400 hover:text-gray-600 rounded-md hover:bg-gray-100"
                    title="Copy short URL"
                  >
                    {copiedId === link.id ? <Check size={18} /> : <Copy size={18} />}
                  </button>
                  <button
                    onClick={() => navigate(`/analytics/${link.id}`)}
                    className="p-2 text-gray-400 hover:text-indigo-600 rounded-md hover:bg-indigo-50"
                    title="View analytics"
                  >
                    <BarChart3 size={18} />
                  </button>
                  <button
                    onClick={() => setDeleteTarget(link.id)}
                    className="p-2 text-gray-400 hover:text-red-600 rounded-md hover:bg-red-50"
                    title="Delete link"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete Link"
        message={`Are you sure you want to delete ${SHORT_DOMAIN}/${deleteTarget}? All analytics data will be lost.`}
        onConfirm={handleDeleteConfirm}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

function SkeletonList() {
  return (
    <div className="space-y-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="bg-white border border-gray-200 rounded-lg p-4 flex items-center gap-4">
          <div className="w-12 h-12 bg-gray-200 rounded animate-pulse-skeleton hidden sm:block" />
          <div className="flex-1 space-y-2">
            <div className="h-4 bg-gray-200 rounded w-48 animate-pulse-skeleton" />
            <div className="h-3 bg-gray-200 rounded w-64 animate-pulse-skeleton" />
          </div>
          <div className="flex gap-1">
            <div className="w-9 h-9 bg-gray-200 rounded-md animate-pulse-skeleton" />
            <div className="w-9 h-9 bg-gray-200 rounded-md animate-pulse-skeleton" />
            <div className="w-9 h-9 bg-gray-200 rounded-md animate-pulse-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}

function CreateLinkForm({
  onSubmit,
}: {
  onSubmit: (data: { original: string; customSlug?: string; expiresAt?: string; password?: string }) => Promise<void>;
}) {
  const [original, setOriginal] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [slugError, setSlugError] = useState('');

  const validateSlug = (slug: string) => {
    if (!slug) { setSlugError(''); return; }
    if (!/^[a-zA-Z0-9_-]+$/.test(slug)) {
      setSlugError('Only letters, numbers, hyphens, and underscores');
    } else {
      setSlugError('');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!original.startsWith('http://') && !original.startsWith('https://')) {
      return;
    }
    if (slugError) return;
    setSubmitting(true);
    try {
      await onSubmit({
        original,
        customSlug: customSlug || undefined,
        expiresAt: expiresAt || undefined,
        password: password || undefined,
      });
      setOriginal('');
      setCustomSlug('');
      setExpiresAt('');
      setPassword('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="bg-white border border-gray-200 rounded-lg p-6 mb-6 space-y-4"
    >
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Destination URL *
        </label>
        <input
          type="url"
          value={original}
          onChange={(e) => setOriginal(e.target.value)}
          required
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          placeholder="https://example.com/very/long/url"
        />
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700 mb-1">
          Custom Slug (optional)
        </label>
        <div className="flex items-center gap-1 text-sm text-gray-500">
          <span className="whitespace-nowrap">{SHORT_DOMAIN}/</span>
          <input
            type="text"
            value={customSlug}
            onChange={(e) => { setCustomSlug(e.target.value); validateSlug(e.target.value); }}
            className={`flex-1 px-3 py-2 border rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500 ${slugError ? 'border-red-300' : 'border-gray-300'}`}
            placeholder="my-link"
          />
        </div>
        {slugError && <p className="text-red-500 text-xs mt-1">{slugError}</p>}
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Expires At (optional)
          </label>
          <input
            type="datetime-local"
            value={expiresAt}
            onChange={(e) => setExpiresAt(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">
            Password Protect (optional)
          </label>
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="Link password"
          />
        </div>
      </div>
      <button
        type="submit"
        disabled={submitting || !original || !!slugError}
        className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {submitting ? 'Creating...' : 'Create Short Link'}
      </button>
    </form>
  );
}
