import { useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './lib/supabase';
import GroupPanel, { type Group, type Recipient } from './components/GroupPanel';
import WishlistPanel from './components/WishlistPanel';
import ChatPanel from './components/ChatPanel';
import './App.css';

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [tab, setTab] = useState<'groups' | 'wishlist' | 'chat'>('groups');
  const [selectedGroup, setSelectedGroup] = useState<Group | null>(null);
  const [recipient, setRecipient] = useState<Recipient | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data: listener } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => listener.subscription.unsubscribe();
  }, []);

  const signInWithDiscord = async () => {
    setAuthError(null);
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'discord',
      options: {
        redirectTo: window.location.origin + window.location.pathname,
      },
    });
    if (error) setAuthError(error.message);
  };

  if (!session) {
    return (
      <main className="auth-shell">
        <div className="card stack auth-card" style={{ textAlign: 'center' }}>
          <h1 className="logo">GiftExchange</h1>
          <p className="muted">
            Sign in with Discord to join groups, share wishlists, and get DM alerts for anonymous messages.
          </p>
          {authError && <div className="alert">{authError}</div>}
          <button
            type="button"
            className="btn-primary"
            style={{ background: '#5865F2', color: '#fff', marginTop: 8 }}
            onClick={signInWithDiscord}
          >
            Continue with Discord
          </button>
        </div>
      </main>
    );
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <h1 className="logo">GiftExchange</h1>
        <nav className="tabs">
          {(['groups', 'wishlist', 'chat'] as const).map((t) => (
            <button
              key={t}
              className={tab === t ? 'active' : ''}
              onClick={() => setTab(t)}
            >
              {t.charAt(0).toUpperCase() + t.slice(1)}
            </button>
          ))}
        </nav>
        <button className="btn-text-danger" onClick={() => supabase.auth.signOut()}>
          Sign Out
        </button>
      </header>

      <main className="content">
        {tab === 'groups' && (
          <GroupPanel
            userId={session.user.id}
            selectedGroup={selectedGroup}
            recipient={recipient}
            onSelectGroup={(g, r) => {
              setSelectedGroup(g);
              setRecipient(r);
            }}
          />
        )}
        {tab === 'wishlist' && (
          <WishlistPanel userId={session.user.id} recipient={recipient} />
        )}
        {tab === 'chat' && (
          <ChatPanel
            groupId={selectedGroup?.is_drawn ? selectedGroup.id : null}
            recipientName={recipient?.display_name ?? null}
          />
        )}
      </main>
    </div>
  );
}