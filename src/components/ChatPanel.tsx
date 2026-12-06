import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

interface Message {
  id: string;
  sender_role: 'giver' | 'receiver';
  body: string;
  created_at: string;
}

interface Props {
  groupId: string | null;
  recipientName: string | null;
}

export default function ChatPanel({ groupId, recipientName }: Props) {
  const [perspective, setPerspective] = useState<'as_giver' | 'as_receiver'>('as_giver');
  const [threadToken, setThreadToken] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState('');

  useEffect(() => {
    if (!groupId) {
      setThreadToken(null);
      setMessages([]);
      return;
    }

    let active = true;
    const initThread = async () => {
      const { data: token } = await supabase.rpc('get_my_thread_token', {
        p_group_id: groupId,
        p_perspective: perspective,
      });

      if (!active || !token) return;
      setThreadToken(token);

      const { data: history } = await supabase
        .from('anonymous_messages')
        .select('id, sender_role, body, created_at')
        .eq('thread_token', token)
        .order('created_at', { ascending: true });

      if (active && history) setMessages(history as Message[]);
    };

    initThread();
    return () => {
      active = false;
    };
  }, [groupId, perspective]);

  useEffect(() => {
    if (!threadToken) return;

    const channel = supabase
      .channel(`anon-chat-${threadToken}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'anonymous_messages',
          filter: `thread_token=eq.${threadToken}`,
        },
        (payload) => {
          const incoming = payload.new as Message;
          setMessages((prev) =>
            prev.some((m) => m.id === incoming.id) ? prev : [...prev, incoming]
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [threadToken]);

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupId || !draft.trim()) return;

    const text = draft.trim();
    setDraft('');
    await supabase.rpc('send_anonymous_message', {
      p_group_id: groupId,
      p_perspective: perspective,
      p_body: text,
    });
  };

  if (!groupId) {
    return (
      <div className="panel">
        <p className="muted">Select a drawn group first to open anonymous messaging.</p>
      </div>
    );
  }

  const myRole = perspective === 'as_giver' ? 'giver' : 'receiver';

  return (
    <div className="panel chat-layout">
      <div className="segmented">
        <button
          className={perspective === 'as_giver' ? 'active' : ''}
          onClick={() => setPerspective('as_giver')}
        >
          To {recipientName ?? 'Recipient'} (Anon)
        </button>
        <button
          className={perspective === 'as_receiver' ? 'active' : ''}
          onClick={() => setPerspective('as_receiver')}
        >
          From My Secret Giver
        </button>
      </div>

      <div className="chat-box">
        {messages.length === 0 && (
          <p className="muted">
            {perspective === 'as_giver'
              ? 'Ask your recipient about sizes, colors, or shipping details anonymously.'
              : 'No messages from your secret giver yet.'}
          </p>
        )}
        {messages.map((m) => {
          const isMe = m.sender_role === myRole;
          return (
            <div key={m.id} className={`bubble ${isMe ? 'me' : 'them'}`}>
              <span className="sender-tag">
                {isMe
                  ? 'You'
                  : m.sender_role === 'giver'
                  ? 'Your Secret Giver'
                  : recipientName ?? 'Recipient'}
              </span>
              <div>{m.body}</div>
            </div>
          );
        })}
      </div>

      <form className="row" onSubmit={sendMessage}>
        <input
          placeholder="Type an anonymous message..."
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" className="btn-primary">Send</button>
      </form>
    </div>
  );
}