import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import {
  RETAILER_META,
  type Retailer,
  detectRetailer,
  normalizeUrl,
} from '../utils/retailers';
import type { Recipient } from './GroupPanel';

interface WishlistItem {
  id: string;
  retailer: Retailer;
  title: string;
  product_url: string;
  price_note: string | null;
}

interface Props {
  userId: string;
  recipient: Recipient | null;
}

export default function WishlistPanel({ userId, recipient }: Props) {
  const [mode, setMode] = useState<'mine' | 'recipient'>('mine');
  const [items, setItems] = useState<WishlistItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [priceNote, setPriceNote] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const targetUserId = mode === 'mine' ? userId : recipient?.id;

  const loadWishlist = async () => {
    if (!targetUserId) {
      setItems([]);
      return;
    }
    const { data } = await supabase
      .from('wishlist_items')
      .select('*')
      .eq('user_id', targetUserId)
      .order('created_at', { ascending: false });
    if (data) setItems(data as WishlistItem[]);
  };

  useEffect(() => {
    loadWishlist();
  }, [mode, targetUserId]);

  const addItem = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    const retailer = detectRetailer(url);
    if (!retailer) {
      setErrorMsg('Please paste a valid Amazon, Temu, or Alibaba product URL.');
      return;
    }
    if (!title.trim()) {
      setErrorMsg('Please enter an item name.');
      return;
    }

    const { error } = await supabase.from('wishlist_items').insert({
      user_id: userId,
      retailer,
      title: title.trim(),
      product_url: normalizeUrl(url),
      price_note: priceNote.trim() || null,
    });

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    setTitle('');
    setUrl('');
    setPriceNote('');
    loadWishlist();
  };

  const removeItem = async (id: string) => {
    await supabase.from('wishlist_items').delete().eq('id', id);
    loadWishlist();
  };

  return (
    <div className="panel">
      <div className="segmented">
        <button
          className={mode === 'mine' ? 'active' : ''}
          onClick={() => setMode('mine')}
        >
          My Wishlist
        </button>
        <button
          className={mode === 'recipient' ? 'active' : ''}
          onClick={() => setMode('recipient')}
        >
          {recipient ? `${recipient.display_name}'s Wishlist` : "Recipient's Wishlist"}
        </button>
      </div>

      {mode === 'mine' && (
        <div className="card stack">
          <h3>Quick Search Stores</h3>
          <input
            placeholder="Search term (e.g., wireless mouse)"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <div className="row">
            {(['amazon', 'temu', 'alibaba'] as Retailer[]).map((r) => (
              <a
                key={r}
                className="store-chip"
                style={{ borderColor: RETAILER_META[r].color, color: RETAILER_META[r].color }}
                href={RETAILER_META[r].searchUrl(searchQuery || 'gift ideas')}
                target="_blank"
                rel="noopener noreferrer"
              >
                Search {RETAILER_META[r].label} ↗
              </a>
            ))}
          </div>

          <h3>Add Product Link</h3>
          {errorMsg && <div className="alert">{errorMsg}</div>}
          <form className="stack" onSubmit={addItem}>
            <input
              placeholder="Item name"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <input
              placeholder="Paste Amazon, Temu, or Alibaba URL"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
            <input
              placeholder="Optional size, color, or price note"
              value={priceNote}
              onChange={(e) => setPriceNote(e.target.value)}
            />
            <button type="submit" className="btn-primary">Save to My Wishlist</button>
          </form>
        </div>
      )}

      {mode === 'recipient' && !recipient ? (
        <p className="muted">Select a drawn group in the Groups tab to view your recipient's wishlist.</p>
      ) : (
        <div className="stack">
          {items.length === 0 && <p className="muted">No wishlist items yet.</p>}
          {items.map((item) => (
            <div key={item.id} className="card">
              <div className="row-between">
                <strong>{item.title}</strong>
                <span style={{ color: RETAILER_META[item.retailer].color, fontWeight: 700 }}>
                  {RETAILER_META[item.retailer].label}
                </span>
              </div>
              {item.price_note && <p className="muted">{item.price_note}</p>}
              <div className="row-between" style={{ marginTop: 10 }}>
                <a
                  href={item.product_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="link"
                >
                  Open Product ↗
                </a>
                {mode === 'mine' && (
                  <button className="btn-text-danger" onClick={() => removeItem(item.id)}>
                    Remove
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}