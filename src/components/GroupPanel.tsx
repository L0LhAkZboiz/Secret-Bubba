import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';

export interface Group {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  is_drawn: boolean;
}

export interface Recipient {
  id: string;
  display_name: string;
}

interface Props {
  userId: string;
  selectedGroup: Group | null;
  recipient: Recipient | null;
  onSelectGroup: (group: Group, recipient: Recipient | null) => void;
}

export default function GroupPanel({
  userId,
  selectedGroup,
  recipient,
  onSelectGroup,
}: Props) {
  const [groups, setGroups] = useState<Group[]>([]);
  const [newGroupName, setNewGroupName] = useState('');
  const [inviteCode, setInviteCode] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadGroups = async () => {
    const { data, error } = await supabase
      .from('groups')
      .select('*')
      .order('created_at', { ascending: false });
    if (!error && data) setGroups(data as Group[]);
  };

  useEffect(() => {
    loadGroups();
  }, []);

  const createGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    setStatusMsg(null);

    const { data: group, error } = await supabase
      .from('groups')
      .insert({ name: newGroupName.trim(), created_by: userId })
      .select()
      .single();

    if (error || !group) {
      setStatusMsg(error?.message ?? 'Could not create group.');
      return;
    }

    await supabase.from('group_members').insert({ group_id: group.id, user_id: userId });
    setNewGroupName('');
    loadGroups();
  };

  const joinGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;
    setStatusMsg(null);

    const { error } = await supabase.rpc('join_group_by_code', {
      p_invite_code: inviteCode.trim(),
    });
    if (error) {
      setStatusMsg(error.message);
      return;
    }
    setInviteCode('');
    loadGroups();
  };

  const selectAndLoadAssignment = async (group: Group) => {
    let matched: Recipient | null = null;
    if (group.is_drawn) {
      const { data } = await supabase
        .from('assignments')
        .select('receiver_id, profiles!assignments_receiver_id_fkey(id, display_name)')
        .eq('group_id', group.id)
        .eq('giver_id', userId)
        .single();

      const profile = (data as any)?.profiles;
      if (profile) {
        matched = { id: profile.id, display_name: profile.display_name };
      }
    }
    onSelectGroup(group, matched);
  };

  const runDraw = async (group: Group) => {
    setStatusMsg(null);
    const { error } = await supabase.rpc('draw_group_assignments', { p_group_id: group.id });
    if (error) {
      setStatusMsg(error.message);
      return;
    }
    setStatusMsg('Assignments drawn! Everyone has been anonymously matched.');
    await loadGroups();
    await selectAndLoadAssignment({ ...group, is_drawn: true });
  };

  return (
    <div className="panel">
      {statusMsg && <div className="alert">{statusMsg}</div>}

      <div className="grid-2">
        <form className="card" onSubmit={createGroup}>
          <h3>Create a Group</h3>
          <div className="row">
            <input
              placeholder="Group name (e.g., Winter Exchange)"
              value={newGroupName}
              onChange={(e) => setNewGroupName(e.target.value)}
            />
            <button type="submit" className="btn-primary">Create</button>
          </div>
        </form>

        <form className="card" onSubmit={joinGroup}>
          <h3>Join with Invite Code</h3>
          <div className="row">
            <input
              placeholder="6-character code"
              value={inviteCode}
              onChange={(e) => setInviteCode(e.target.value.toUpperCase())}
            />
            <button type="submit" className="btn-primary">Join</button>
          </div>
        </form>
      </div>

      {selectedGroup?.is_drawn && recipient && (
        <div className="match-banner">
          <span className="label">YOUR ASSIGNED RECIPIENT ({selectedGroup.name})</span>
          <h2>{recipient.display_name}</h2>
          <p className="muted">Use the Wishlist and Chat tabs above to interact.</p>
        </div>
      )}

      <h3>Your Groups</h3>
      <div className="stack">
        {groups.length === 0 && <p className="muted">No groups yet. Create or join one above.</p>}
        {groups.map((g) => {
          const isSelected = selectedGroup?.id === g.id;
          return (
            <div
              key={g.id}
              className={`card clickable ${isSelected ? 'selected' : ''}`}
              onClick={() => selectAndLoadAssignment(g)}
            >
              <div className="row-between">
                <strong>{g.name}</strong>
                <span className="badge">{g.is_drawn ? 'Matched' : 'Open'}</span>
              </div>
              <p className="muted">
                Invite Code: <code>{g.invite_code}</code>
              </p>
              {!g.is_drawn && g.created_by === userId && (
                <button
                  type="button"
                  className="btn-danger"
                  onClick={(e) => {
                    e.stopPropagation();
                    runDraw(g);
                  }}
                >
                  Draw Anonymous Assignments
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}