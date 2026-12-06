import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DISCORD_BOT_TOKEN = Deno.env.get('DISCORD_BOT_TOKEN')!;
const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const APP_URL = Deno.env.get('APP_URL') ?? 'https://your-app.vercel.app';

const supabaseAdmin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

interface WebhookPayload {
  record: {
    id: string;
    assignment_id: string;
    sender_role: 'giver' | 'receiver';
    body: string;
  };
}

Deno.serve(async (req) => {
  try {
    const payload: WebhookPayload = await req.json();
    const msg = payload.record;
    if (!msg?.assignment_id) {
      return new Response('Missing record', { status: 400 });
    }

    const { data: assignment, error: assignErr } = await supabaseAdmin
      .from('assignments')
      .select('giver_id, receiver_id, groups(name)')
      .eq('id', msg.assignment_id)
      .single();

    if (assignErr || !assignment) {
      return new Response('Assignment not found', { status: 404 });
    }

    const targetUserId =
      msg.sender_role === 'giver' ? assignment.receiver_id : assignment.giver_id;

    const { data: profile } = await supabaseAdmin
      .from('profiles')
      .select('discord_id')
      .eq('id', targetUserId)
      .single();

    if (!profile?.discord_id) {
      return new Response('Target user has no linked Discord ID', { status: 200 });
    }

    const dmRes = await fetch('https://discord.com/api/v10/users/@me/channels', {
      method: 'POST',
      headers: {
        Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ recipient_id: profile.discord_id }),
    });

    if (!dmRes.ok) {
      console.error('Failed to open DM channel:', await dmRes.text());
      return new Response('Could not open DM channel', { status: 200 });
    }

    const dmChannel = await dmRes.json();
    const groupName = (assignment as any).groups?.name ?? 'your gift exchange';
    const senderLabel =
      msg.sender_role === 'giver' ? 'Your Secret Giver' : 'Your Assigned Recipient';

    await fetch(`https://discord.com/api/v10/channels/${dmChannel.id}/messages`, {
      method: 'POST',
      headers: {
        Authorization: `Bot ${DISCORD_BOT_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        embeds: [
          {
            title: `New Anonymous Message (${groupName})`,
            description: `**${senderLabel}** sent you a message:\n> ${msg.body.slice(0, 300)}`,
            color: 0x00bfa6,
            footer: { text: `Reply anonymously at ${APP_URL}` },
          },
        ],
      }),
    });

    return new Response(JSON.stringify({ ok: true }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    console.error(err);
    return new Response('Internal error', { status: 500 });
  }
});