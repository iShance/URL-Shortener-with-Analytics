import { useState, useEffect } from 'react';
import { getLinks, createLink, deleteLink, SHORT_DOMAIN, type Link } from '@/lib/api';
import { QRCodeSVG } from 'qrcode.react';
import { LinkIcon, Trash2, BarChart3, Copy, Check } from 'lucide-react';
import { useNavigate } from 'react-router-dom';



export default function Dashboard() {
  const [links, setLinks] = useState<Link[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const navigate = useNavigate();

  const fetchLinks = async () => {
    setLoading(true);
    try {
      const data = await getLinks();
      setLinks(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLinks();
  }, []);

  const handleCreate = async (data: Parameters<typeof createLink>[0]) => {
    await createLink(data);
    setShowCreate(false);
    fetchLinks();
  };

  const handleDelete = async (id: string) => {
    await deleteLink(id);
    fetchLinks();
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-bold">Your Links</h1>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 text-sm"
        >
          {showCreate ? 'Cancel' : 'Create Link'}
        </button>
      </div>

      {showCreate && (
        <CreateLinkForm onSubmit={handleCreate} />
      )}

      {loading ? (
        <p className="text-gray-500">Loading...</p>
      ) : links.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <LinkIcon size={48} className="mx-auto mb-3 opacity-40" />
          <p>No links yet. Create your first one!</p>
        </div>
      ) : (
        <div className="space-y-3">
          {links.map((link) => {
            const shortUrl = `https://${SHORT_DOMAIN}/${link.id}`;
            return (
              <div
                key={link.id}
                className="bg-white border border-gray-200 rounded-lg p-4 flex items-center gap-4"
              >
                <div className="flex-shrink-0">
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
                  <p className="text-xs text-gray-400">
                    {link.total_clicks} clicks
                    {link.expires_at &&
                      ` · Expires ${new Date(link.expires_at).toLocaleDateString()}`}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => copyToClipboard(shortUrl, link.id)}
                    className="p-2 text-gray-400 hover:text-gray-600"
                    title="Copy short URL"
                  >
                    {copiedId === link.id ? <Check size={18} /> : <Copy size={18} />}
                  </button>
                  <button
                    onClick={() => navigate(`/analytics/${link.id}`)}
                    className="p-2 text-gray-400 hover:text-indigo-600"
                    title="View analytics"
                  >
                    <BarChart3 size={18} />
                  </button>
                  <button
                    onClick={() => handleDelete(link.id)}
                    className="p-2 text-gray-400 hover:text-red-600"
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
    </div>
  );
}

function CreateLinkForm({
  onSubmit,
}: {
  onSubmit: (data: {
    original: string;
    customSlug?: string;
    expiresAt?: string;
    password?: string;
  }) => Promise<void>;
}) {
  const [original, setOriginal] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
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
          Destination URL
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
          <span>{SHORT_DOMAIN}/</span>
          <input
            type="text"
            value={customSlug}
            onChange={(e) => setCustomSlug(e.target.value)}
            className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-indigo-500"
            placeholder="my-link"
          />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-4">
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
        disabled={submitting || !original}
        className="px-4 py-2 bg-indigo-600 text-white rounded-md hover:bg-indigo-700 disabled:opacity-50"
      >
        {submitting ? 'Creating...' : 'Create Short Link'}
      </button>
    </form>
  );
}
