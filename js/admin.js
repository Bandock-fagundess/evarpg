// Painel do dono (só aparece para contas com is_admin)
import { esc } from './sheet.js';
import { toast } from './table.js';
import { pControle } from './evacontrol.js';

const fmt = d => d ? new Date(d).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: '2-digit', hour: '2-digit', minute: '2-digit' }) : '—';

export async function pDono(el, { sb, me, go }) {
  el.innerHTML = `<div class="page"><h2>👑 Painel do dono</h2><p class="lead">Tudo o que acontece no EVA RPG. Só a sua conta vê esta página.</p>
    <div class="grid" id="stats" style="grid-template-columns:repeat(auto-fill,minmax(150px,1fr));margin-bottom:18px"></div>
    <div class="row" style="gap:6px;flex-wrap:wrap;margin-bottom:12px" id="tabs">
      <button class="btn sm" data-t="usuarios">Usuários</button><button class="btn sm ghost" data-t="salas">Salas</button>
      <button class="btn sm ghost" data-t="denuncias">Denúncias</button><button class="btn sm ghost" data-t="conteudo">Conteúdo criado</button><button class="btn sm ghost" data-t="controle">🎛️ Controle da Eva</button>
    </div><div id="tab"></div></div>`;
  const { data: st, error } = await sb.rpc('eva_admin_stats');
  if (error) { el.querySelector('#stats').innerHTML = `<div class="empty">${esc(error.message)}</div>`; return; }
  const L = { usuarios: 'Usuários', ativos_hoje: 'Ativos em 24 h', ativos_7d: 'Ativos em 7 dias', novos_7d: 'Novos em 7 dias', salas: 'Salas', fichas: 'Fichas', sistemas: 'Sistemas criados', campanhas: 'Campanhas', mensagens: 'Mensagens', denuncias_abertas: 'Denúncias abertas', banidos: 'Suspensos' };
  el.querySelector('#stats').innerHTML = Object.entries(L).map(([k, l]) => `<div class="card" style="padding:12px"><div style="font-family:var(--fM);font-size:26px;color:${k === 'denuncias_abertas' && st[k] ? 'var(--blood)' : 'var(--amber2)'}">${st[k] ?? 0}</div><div style="color:var(--mute);font-size:14px">${l}</div></div>`).join('');
  const tabs = { usuarios, salas, denuncias, conteudo, controle: box => pControle(box, { sb, me }) };
  el.querySelector('#tabs').onclick = e => { const t = e.target.dataset.t; if (!t) return; el.querySelectorAll('#tabs button').forEach(b => b.className = 'btn sm ' + (b.dataset.t === t ? '' : 'ghost')); tabs[t](el.querySelector('#tab')); };
  usuarios(el.querySelector('#tab'));

  async function usuarios(box) {
    box.innerHTML = '<div class="empty">Carregando...</div>';
    const { data, error } = await sb.rpc('eva_admin_users'); if (error) return box.innerHTML = esc(error.message);
    box.innerHTML = `<input id="q" placeholder="Buscar usuário..." style="max-width:280px;margin-bottom:10px"><div style="overflow:auto"><table class="adm"><thead><tr><th>Usuário</th><th>Criou a conta</th><th>Último login</th><th>Visto por último</th><th>Visitas</th><th>Mesas</th><th>Criações</th><th>Denúncias</th><th>Status</th><th></th></tr></thead><tbody></tbody></table></div>
      <p style="color:var(--mute);font-size:13px;margin-top:8px">Senhas nunca ficam visíveis para ninguém, nem para o dono: elas são guardadas criptografadas. A conta só pede usuário e senha, então não há e-mail ou telefone dos jogadores.</p>`;
    const draw = q => box.querySelector('tbody').innerHTML = data.filter(u => !q || u.username.includes(q)).map(u => `<tr>
      <td><b>${esc(u.username)}</b>${u.is_admin ? ' 👑' : ''}</td><td>${fmt(u.created_at)}</td><td>${fmt(u.last_sign_in)}</td><td>${fmt(u.last_seen)}</td>
      <td>${u.visits}</td><td>${u.rooms}</td><td>${u.items}</td><td style="color:${u.reports_against ? 'var(--blood)' : ''}">${u.reports_against}</td>
      <td>${u.banned ? '<span style="color:var(--blood)">suspenso</span>' : 'ativo'}</td>
      <td style="white-space:nowrap">${u.is_admin ? '' : `<button class="btn sm ghost" data-ban="${u.id}" data-v="${!u.banned}">${u.banned ? 'Reativar' : 'Suspender'}</button> <button class="btn sm red" data-del="${u.id}" data-n="${esc(u.username)}">Apagar</button>`}</td></tr>`).join('');
    draw('');
    const tst = (data || []).filter(u => /^hark_/i.test(u.username) && !u.is_admin);
    if (tst.length) {
      const c = document.createElement('div'); c.className = 'card'; c.style.cssText = 'margin:0 0 12px;padding:12px;display:flex;gap:12px;align-items:center;flex-wrap:wrap';
      c.innerHTML = `<div style="flex:1;min-width:220px"><b>🧹 Contas de teste do Hark: ${tst.length}</b><div style="color:var(--mute);font-size:13px">São as contas que começam com <span class="mono">hark_</span>, criadas só para testar o site. Apagar remove a conta e tudo o que ela criou.</div></div><button class="btn sm red" id="delTst">Apagar todas as contas de teste</button>`;
      box.prepend(c);
      c.querySelector('#delTst').onclick = async () => {
        if (!confirm(`Apagar as ${tst.length} contas de teste (hark_...) e tudo o que elas criaram?`)) return;
        const b = c.querySelector('#delTst'); b.disabled = true; let n = 0, fail = 0;
        for (const u of tst) { const { error } = await sb.rpc('eva_admin_delete_user', { p_id: u.id }); error ? fail++ : n++; b.textContent = `Apagando... ${n + fail}/${tst.length}`; }
        toast(fail ? `${n} apagadas, ${fail} com erro` : `Pronto! ${n} contas de teste apagadas`); usuarios(box);
      };
    }
    box.querySelector('#q').oninput = e => draw(e.target.value.toLowerCase());
    box.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ban) {
        const v = b.dataset.v === 'true', tr = b.closest('tr'), st = tr?.children[tr.children.length - 2];
        const paint = x => { b.dataset.v = String(!x); b.textContent = x ? 'Reativar' : 'Suspender'; if (st) st.innerHTML = x ? '<span style="color:var(--blood)">suspenso</span>' : 'ativo'; const u = (data || []).find(q => q.id === b.dataset.ban); if (u) u.banned = x; };
        paint(v); toast(v ? 'Usuário suspenso agora' : 'Usuário reativado agora');
        const { error } = await sb.from('eva_profiles').update({ banned: v }).eq('id', b.dataset.ban);
        if (error) { paint(!v); toast('Não deu: ' + error.message); }
      }
      if (b.dataset.del && confirm(`Apagar a conta "${b.dataset.n}" e tudo o que ela criou? Não dá para desfazer.`)) { const { error } = await sb.rpc('eva_admin_delete_user', { p_id: b.dataset.del }); toast(error ? error.message : 'Conta apagada'); usuarios(box); }
    };
  }
  async function salas(box) {
    box.innerHTML = '<div class="empty">Carregando...</div>';
    const { data: rooms } = await sb.from('eva_rooms').select('code,name,owner,created_at,updated_at,system_id').order('updated_at', { ascending: false });
    const { data: mem } = await sb.from('eva_room_members').select('room_code,user_id,role');
    const { data: prof } = await sb.from('eva_profiles').select('id,username');
    const name = id => prof?.find(p => p.id === id)?.username || '?';
    box.innerHTML = rooms?.length ? `<div style="overflow:auto"><table class="adm"><thead><tr><th>Código</th><th>Mesa</th><th>Mestre</th><th>Jogadores</th><th>Criada</th><th>Último uso</th><th></th></tr></thead><tbody>${rooms.map(r => `<tr><td class="mono">${r.code}</td><td>${esc(r.name)}</td><td>${esc(name(r.owner))}</td>
      <td>${(mem || []).filter(m => m.room_code === r.code && m.role !== 'mestre').map(m => esc(name(m.user_id))).join(', ') || '—'}</td><td>${fmt(r.created_at)}</td><td>${fmt(r.updated_at)}</td>
      <td style="white-space:nowrap"><button class="btn sm ghost" data-chat="${r.code}">Conversa</button> <button class="btn sm ghost" data-open="${r.code}">Entrar</button> <button class="btn sm red" data-rdel="${r.code}">Apagar</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nenhuma sala ainda.</div>';
    box.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.open) { await sb.rpc('eva_join_room', { p_code: b.dataset.open }); const { data } = await sb.from('eva_rooms').select('*').eq('code', b.dataset.open).single(); go('mesa', data); }
      if (b.dataset.rdel && confirm('Apagar a sala ' + b.dataset.rdel + '?')) { await sb.from('eva_rooms').delete().eq('code', b.dataset.rdel); salas(box); }
      if (b.dataset.chat) {
        const { data } = await sb.from('eva_chat').select('username,kind,text,created_at').eq('room_code', b.dataset.chat).order('created_at').limit(500);
        const m = document.createElement('div'); m.className = 'modal';
        m.innerHTML = `<div class="card"><h3>Conversa da sala ${b.dataset.chat}</h3><div class="gen" style="max-height:60vh;overflow:auto;font-size:15px">${(data || []).map(c => `<div><span style="color:var(--mute);font-family:var(--fM);font-size:12px">${fmt(c.created_at)}</span> <b>${esc(c.username)}</b>${c.kind === 'roll' ? ' 🎲' : ''}: ${esc(c.text)}</div>`).join('') || 'Sem mensagens.'}</div><div class="row" style="margin-top:10px"><div class="sp"></div><button class="btn sm ghost">Fechar</button></div></div>`;
        m.onclick = ev => { if (ev.target === m || ev.target.tagName === 'BUTTON') m.remove(); }; document.body.appendChild(m);
      }
    };
  }
  async function denuncias(box) {
    const { data } = await sb.from('eva_reports').select('*').order('created_at', { ascending: false });
    const { data: prof } = await sb.from('eva_profiles').select('id,username,banned');
    box.innerHTML = data?.length ? `<div style="overflow:auto"><table class="adm"><thead><tr><th>Quando</th><th>Quem denunciou</th><th>Denunciado</th><th>Sala</th><th>Motivo</th><th>Status</th><th></th></tr></thead><tbody>${data.map(r => {
      const t = prof?.find(p => p.username === r.target_username);
      return `<tr><td>${fmt(r.created_at)}</td><td>${esc(prof?.find(p => p.id === r.reporter)?.username || '?')}</td><td><b>${esc(r.target_username || '—')}</b></td><td class="mono">${esc(r.room_code || '')}</td><td>${esc(r.reason)}</td><td>${r.status}</td>
      <td style="white-space:nowrap">${r.status === 'aberta' ? `<button class="btn sm ghost" data-ok="${r.id}">Resolvida</button>` : ''} ${t && !t.banned ? `<button class="btn sm red" data-ban="${t.id}" data-r="${r.id}">Suspender</button>` : ''}</td></tr>`;
    }).join('')}</tbody></table></div>` : '<div class="empty">Nenhuma denúncia. 🎉</div>';
    box.onclick = async e => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.ok) await sb.from('eva_reports').update({ status: 'resolvida' }).eq('id', b.dataset.ok);
      if (b.dataset.ban) { await sb.from('eva_profiles').update({ banned: true }).eq('id', b.dataset.ban); await sb.from('eva_reports').update({ status: 'resolvida' }).eq('id', b.dataset.r); toast('Usuário suspenso'); }
      denuncias(box);
    };
  }
  async function conteudo(box) {
    const { data } = await sb.from('eva_items').select('id,kind,name,owner,updated_at').order('updated_at', { ascending: false }).limit(300);
    const { data: prof } = await sb.from('eva_profiles').select('id,username');
    box.innerHTML = data?.length ? `<div style="overflow:auto"><table class="adm"><thead><tr><th>Tipo</th><th>Nome</th><th>Dono</th><th>Atualizado</th><th></th></tr></thead><tbody>${data.map(i => `<tr><td>${i.kind}</td><td>${esc(i.name)}</td><td>${esc(prof?.find(p => p.id === i.owner)?.username || '?')}</td><td>${fmt(i.updated_at)}</td><td><button class="btn sm red" data-idel="${i.id}">Apagar</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="empty">Nada criado ainda.</div>';
    box.onclick = async e => { const b = e.target.closest('button'); if (b?.dataset.idel && confirm('Apagar este conteúdo?')) { await sb.from('eva_items').delete().eq('id', b.dataset.idel); conteudo(box); } };
  }
}
