// Chamada de voz, câmera e transmissão de tela (WebRTC em malha, sinalização pelo Supabase Realtime)
const ICE = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }, { urls: 'stun:global.stun.twilio.com:3478' }];

export class VoiceRoom {
  constructor(sb, key, me, onChange) {
    this.sb = sb; this.key = key; this.me = me; this.onChange = onChange || (() => { });
    this.peers = new Map(); // id -> {pc, name, stream, polite, making, ignore}
    this.local = new MediaStream(); this.mic = null; this.cam = null; this.scr = null; this.muted = false; this.deaf = false;
    this.speaking = new Set(); this.ac = null; this.meters = new Map();
  }
  async join() {
    try { this.mic = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })).getAudioTracks()[0]; this.local.addTrack(this.mic); }
    catch { this.mic = null; this.noMic = true; }
    this.meter('me', this.local);
    this.ch = this.sb.channel('eva-voz-' + this.key, { config: { broadcast: { self: false }, presence: { key: this.me.id } } });
    this.ch.on('broadcast', { event: 'sig' }, ({ payload }) => { if (payload.to === this.me.id) this.onSig(payload); })
      .on('broadcast', { event: 'st' }, ({ payload }) => { const p = this.peers.get(payload.id); if (p) { Object.assign(p, { muted: payload.muted, cam: payload.cam, scr: payload.scr, scrId: payload.scrId }); this.onChange(); } })
      .on('presence', { event: 'sync' }, () => this.syncPeers())
      .subscribe(s => { if (s === 'SUBSCRIBED') { this.ch.track({ id: this.me.id, u: this.me.username }); } });
    this.onChange();
  }
  syncPeers() {
    const st = this.ch.presenceState(); const here = new Map();
    Object.values(st).flat().forEach(p => { if (p.id !== this.me.id) here.set(p.id, p.u); });
    here.forEach((u, id) => { if (!this.peers.has(id)) this.addPeer(id, u); });
    [...this.peers.keys()].forEach(id => { if (!here.has(id)) this.dropPeer(id); });
    this.onChange();
  }
  addPeer(id, name) {
    const pc = new RTCPeerConnection({ iceServers: ICE });
    const P = { pc, name, stream: new MediaStream(), polite: this.me.id > id, t0: Date.now(), making: false, ignore: false };
    this.peers.set(id, P);
    this.local.getTracks().forEach(t => pc.addTrack(t, this.local));
    pc.ontrack = e => { if (!P.stream.getTracks().includes(e.track)) P.stream.addTrack(e.track); e.track.onended = e.track.onmute = () => this.onChange(); e.track.onunmute = () => this.onChange(); if (e.track.kind === 'audio') this.meter(id, P.stream); this.onChange(); };
    pc.onicecandidate = e => e.candidate && this.sig(id, { cand: e.candidate });
    pc.onnegotiationneeded = async () => { try { P.making = true; await pc.setLocalDescription(); this.sig(id, { sdp: pc.localDescription }); } catch { } finally { P.making = false; } };
    pc.onconnectionstatechange = () => { P.state = pc.connectionState; if (pc.connectionState === 'failed') pc.restartIce(); this.onChange(); };
    this.sendState();
  }
  dropPeer(id) { const P = this.peers.get(id); if (!P) return; P.pc.close(); this.peers.delete(id); this.meters.delete(id); this.speaking.delete(id); }
  sig(to, data) { this.ch.send({ type: 'broadcast', event: 'sig', payload: Object.assign({ from: this.me.id, fu: this.me.username, to }, JSON.parse(JSON.stringify(data))) }); }
  async onSig({ from, fu, sdp, cand }) {
    let P = this.peers.get(from); if (!P) { this.addPeer(from, fu); P = this.peers.get(from); }
    const pc = P.pc;
    try {
      if (sdp) {
        const collision = sdp.type === 'offer' && (P.making || pc.signalingState !== 'stable');
        P.ignore = !P.polite && collision; if (P.ignore) return;
        await pc.setRemoteDescription(sdp);
        if (sdp.type === 'offer') { await pc.setLocalDescription(); this.sig(from, { sdp: pc.localDescription }); }
      } else if (cand) { try { await pc.addIceCandidate(cand); } catch (e) { if (!P.ignore) throw e; } }
    } catch (e) { console.warn('voz', e); }
  }
  sendState() { this.ch?.send({ type: 'broadcast', event: 'st', payload: { id: this.me.id, muted: this.muted || !this.mic, cam: !!this.cam, scr: !!this.scr, scrId: this.scr?.id || null } }); }
  setMute(v) { this.muted = v; if (this.mic) this.mic.enabled = !v; this.sendState(); this.onChange(); }
  setDeaf(v) { this.deaf = v; this.onChange(); }
  addTrack(t) { this.local.addTrack(t); this.peers.forEach(P => P.pc.addTrack(t, this.local)); }
  removeTrack(t) { t.stop(); this.local.removeTrack(t); this.peers.forEach(P => { const s = P.pc.getSenders().find(s => s.track === t); if (s) P.pc.removeTrack(s); }); }
  async toggleCam() {
    if (this.cam) { this.removeTrack(this.cam); this.cam = null; }
    else { try { this.cam = (await navigator.mediaDevices.getUserMedia({ video: { width: 640, height: 360, frameRate: 24 } })).getVideoTracks()[0]; this.cam.contentHint = 'motion'; this.addTrack(this.cam); } catch { this.err = 'Não consegui abrir a câmera. Libere a permissão no navegador.'; } }
    this.sendState(); this.onChange();
  }
  async toggleScreen() {
    if (this.scr) { this.removeTrack(this.scr); this.scr = null; }
    else {
      try { const s = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 15 }, audio: false }); this.scr = s.getVideoTracks()[0]; this.scr.contentHint = 'detail'; this.scr.onended = () => { if (this.scr) { this.removeTrack(this.scr); this.scr = null; this.sendState(); this.onChange(); } }; this.addTrack(this.scr); }
      catch { this.err = 'A transmissão de tela foi cancelada ou não é aceita neste aparelho.'; }
    }
    this.sendState(); this.onChange();
  }
  meter(id, stream) {
    try {
      this.ac = this.ac || new AudioContext(); if (!stream.getAudioTracks().length) return;
      const src = this.ac.createMediaStreamSource(new MediaStream(stream.getAudioTracks())); const an = this.ac.createAnalyser(); an.fftSize = 512; src.connect(an);
      const buf = new Uint8Array(an.fftSize); this.meters.set(id, { an, buf });
      if (!this.mt) this.mt = setInterval(() => {
        let ch = false; this.meters.forEach((m, k) => { m.an.getByteTimeDomainData(m.buf); let s = 0; for (const v of m.buf) s += (v - 128) ** 2; const on = Math.sqrt(s / m.buf.length) > 6 && !(k === 'me' && this.muted); if (on !== this.speaking.has(k)) { on ? this.speaking.add(k) : this.speaking.delete(k); ch = true; } });
        if (ch) this.onChange('speak');
      }, 150);
    } catch { }
  }
  leave() {
    clearInterval(this.mt); this.peers.forEach((_, id) => this.dropPeer(id));
    this.local.getTracks().forEach(t => t.stop()); if (this.ch) this.sb.removeChannel(this.ch); this.ch = null; try { this.ac?.close(); } catch { }
  }
}
