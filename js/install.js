/* EVA RPG · instalação (PWA + APK + PC). Script clássico: roda antes de tudo. */
(function () {
  var APK = 'https://kgbedlednyumxetrfcbc.supabase.co/storage/v1/object/public/downloads/EVA-RPG.apk?download=EVA-RPG.apk';
  var PCZIP = 'https://drive.google.com/uc?export=download&id=1RK_VhIgvhrienliwX4orx2UjDceU9B0G';
  var ua = navigator.userAgent;
  if (/[?&]app=pwa/.test(location.search)) try { sessionStorage.setItem('eviPwa', '1'); } catch (e) {}
  var standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || sessionStorage.getItem('eviPwa') === '1';
  var nativo = /EVARPGApp|Electron/.test(ua) || window.EVA_APP;
  var ios = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var android = /Android/.test(ua);
  var celular = ios || android || /Mobi/.test(ua);
  var promptEv = null;
  window.EVA_INSTALADO = standalone || nativo;
  if ('serviceWorker' in navigator) addEventListener('load', function () { navigator.serviceWorker.register('/sw.js').catch(function () {}); });
  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); promptEv = e; });
  addEventListener('appinstalled', function () { promptEv = null; esconderBanner(); });

  var css = document.createElement('style');
  css.textContent = [
    '.evi-ban{position:fixed;z-index:9000;left:16px;bottom:48px;width:min(360px,calc(100vw - 32px));display:flex;gap:12px;align-items:center;padding:12px 12px 12px 12px;background:linear-gradient(135deg,#1c140d,#120d09);border:1px solid #6b4a22;border-radius:14px;box-shadow:0 12px 40px rgba(0,0,0,.6),0 0 0 1px rgba(232,163,61,.08) inset;color:#f3e6cc;font-family:"Crimson Pro",Georgia,serif;transform:translateY(140%);transition:transform .5s cubic-bezier(.2,.9,.2,1.1)}',
    '.evi-ban.on{transform:none}',
    '@media(max-width:640px){.evi-ban{left:12px;right:12px;bottom:54px;width:auto}}',
    '.evi-ban img{width:48px;height:48px;border-radius:11px;flex:none}',
    '.evi-ban b{display:block;font-family:Cinzel,serif;font-size:15px;letter-spacing:.03em;color:#f6c46a}',
    '.evi-ban small{display:block;color:#b8a688;font-size:13.5px;line-height:1.25}',
    '.evi-ban .evi-go{margin-left:auto;flex:none;background:#e8a33d;color:#1a1008;border:0;border-radius:9px;padding:10px 14px;font:700 14px Cinzel,serif;cursor:pointer;box-shadow:0 0 18px rgba(232,163,61,.35);animation:eviPulse 2.4s infinite}',
    '.evi-ban .evi-x{position:absolute;top:-9px;right:-9px;width:24px;height:24px;border-radius:50%;background:#2a1f15;border:1px solid #6b4a22;color:#b8a688;font-size:15px;line-height:20px;cursor:pointer;padding:0}',
    '@keyframes eviPulse{0%,100%{box-shadow:0 0 10px rgba(232,163,61,.25)}50%{box-shadow:0 0 24px rgba(232,163,61,.6)}}',
    '.evi-ov{position:fixed;inset:0;z-index:9500;background:radial-gradient(circle at 50% 40%,#22170d,#070504 70%);display:flex;align-items:center;justify-content:center;padding:24px;color:#f3e6cc;font-family:"Crimson Pro",Georgia,serif;opacity:0;transition:opacity .35s}',
    '.evi-ov.on{opacity:1}',
    '.evi-box{max-width:420px;width:100%;text-align:center}',
    '.evi-d20{width:120px;height:120px;margin:0 auto 18px;filter:drop-shadow(0 0 22px rgba(232,163,61,.45));animation:eviSpin 3.5s linear infinite}',
    '@keyframes eviSpin{to{transform:rotate(360deg)}}',
    '.evi-box h2{font-family:Cinzel,serif;font-size:26px;letter-spacing:.06em;color:#f6c46a;margin:0 0 6px}',
    '.evi-box p{color:#c9b796;font-size:17px;margin:0 0 16px;line-height:1.4}',
    '.evi-bar{height:6px;background:#2a1f15;border-radius:6px;overflow:hidden;margin:6px 0 10px}',
    '.evi-bar i{display:block;height:100%;width:0;background:linear-gradient(90deg,#4fc1b4,#e8a33d);transition:width .35s}',
    '.evi-msg{font-family:"JetBrains Mono",monospace;font-size:12.5px;color:#8f7f66;min-height:18px}',
    '.evi-seg{display:inline-flex;gap:8px;align-items:center;margin-top:16px;padding:7px 12px;border:1px solid #2e5a52;border-radius:999px;color:#7fd8cc;font-size:14px;background:rgba(79,193,180,.07)}',
    '.evi-btn{display:inline-block;margin:6px 4px 0;padding:11px 18px;border-radius:10px;border:1px solid #e8a33d;background:#e8a33d;color:#1a1008;font:700 14px Cinzel,serif;cursor:pointer;text-decoration:none}',
    '.evi-btn.g{background:none;color:#e8a33d}',
    '.evi-steps{text-align:left;background:#140f0a;border:1px solid #3a2a18;border-radius:12px;padding:12px 16px;margin:8px 0 6px;font-size:16px;color:#d9c8a8}',
    '.evi-steps li{margin:6px 0}'
  ].join('');
  document.head.appendChild(css);

  var D20 = '<svg class="evi-d20" viewBox="0 0 100 100"><polygon points="50,6 90,28 90,72 50,94 10,72 10,28" fill="rgba(232,163,61,.10)" stroke="#e8a33d" stroke-width="2"/><polygon points="50,6 90,72 10,72" fill="none" stroke="#e8a33d" stroke-width="1.2"/><polygon points="50,94 10,28 90,28" fill="none" stroke="#4fc1b4" stroke-width="1"/><text x="50" y="58" text-anchor="middle" font-family="Cinzel" font-size="18" fill="#f6c46a">20</text></svg>';
  var SEG = '<div class="evi-seg">🛡️ Seguro · sem anúncios · sem vírus · feito pelo BANDOCK</div>';
  var ov = null;
  function abrir(html) { fechar(); ov = document.createElement('div'); ov.className = 'evi-ov'; ov.innerHTML = '<div class="evi-box">' + html + '</div>'; document.body.appendChild(ov); requestAnimationFrame(function () { ov.classList.add('on'); }); ov.addEventListener('click', function (e) { if (e.target.dataset && e.target.dataset.fechar !== undefined) fechar(); }); return ov; }
  function fechar() { if (ov) { var o = ov; o.classList.remove('on'); setTimeout(function () { o.remove(); }, 350); ov = null; } }
  function progresso(o, msgs, ms, fim) {
    var bar = o.querySelector('.evi-bar i'), msg = o.querySelector('.evi-msg'), i = 0, n = msgs.length;
    var t = setInterval(function () { i++; bar.style.width = Math.min(100, Math.round(i / n * 100)) + '%'; msg.textContent = msgs[Math.min(i, n - 1)]; if (i >= n) { clearInterval(t); setTimeout(fim, 400); } }, ms / n);
    msg.textContent = msgs[0]; setTimeout(function () { bar.style.width = '6%'; }, 50);
  }
  var MSGS = ['Preparando a mesa...', 'Afiando os dados...', 'Acordando a Eva...', 'Desenhando o ícone...', 'Quase lá...'];

  function instalar() {
    esconderBanner(false);
    if (window.EVA_INSTALADO) return abrir(D20 + '<h2>Já instalado</h2><p>Você já está usando o app do EVA RPG. 🎲</p><button class="evi-btn" data-fechar>Fechar</button>');
    if (promptEv) {
      var o = abrir(D20 + '<h2>Instalando EVA RPG</h2><p>Confirme na janelinha que vai aparecer.</p><div class="evi-bar"><i></i></div><div class="evi-msg"></div><button class="evi-btn g" data-fechar>Agora não</button><br>' + SEG);
      o.querySelector('.evi-bar i').style.width = '12%';
      promptEv.prompt();
      promptEv.userChoice.then(function (c) {
        promptEv = null;
        if (c.outcome === 'accepted') progresso(o, MSGS, 2600, function () { o.querySelector('.evi-box').innerHTML = D20 + '<h2>Pronto!</h2><p>O EVA RPG está ' + (celular ? 'na sua tela inicial' : 'no seu computador, com atalho na área de trabalho') + '. É só abrir por lá.</p><button class="evi-btn" data-fechar>Continuar aqui</button>' + SEG; });
        else fechar();
      });
      return;
    }
    if (ios) return abrir(D20 + '<h2>Instalar no iPhone</h2><p>A Apple pede que seja assim, leva 5 segundos:</p><ol class="evi-steps"><li>Toque em <b>Compartilhar</b> ⬆️ na barra do Safari</li><li>Escolha <b>Adicionar à Tela de Início</b></li><li>Toque em <b>Adicionar</b></li></ol><button class="evi-btn" data-fechar>Entendi</button>' + SEG);
    if (android) {
      var a = abrir(D20 + '<h2>Baixando EVA RPG</h2><p>App para Android.</p><div class="evi-bar"><i></i></div><div class="evi-msg"></div>' + SEG);
      progresso(a, MSGS, 2200, function () {
        location.href = APK;
        a.querySelector('.evi-box').innerHTML = D20 + '<h2>Download iniciado</h2><ol class="evi-steps"><li>Abra o arquivo <b>EVA-RPG.apk</b> nas notificações</li><li>Se o Android perguntar, toque em <b>Configurações</b> e permita instalar desta fonte</li><li>Toque em <b>Instalar</b> e pronto 🎲</li></ol><p style="font-size:14px">O aviso aparece com qualquer app que não vem da Play Store. O EVA RPG só usa a internet, nada mais.</p><a class="evi-btn g" href="' + APK + '">Baixar de novo</a> <button class="evi-btn" data-fechar>Fechar</button>' + SEG;
      });
      return;
    }
    abrir(D20 + '<h2>Instalar no computador</h2><p>No <b>Chrome</b> ou no <b>Edge</b>, é só clicar no ícone de instalar ⊕ na barra de endereço. Ele abre como programa, com ícone próprio.</p><a class="evi-btn g" href="' + PCZIP + '">Baixar versão Windows (.zip)</a> <button class="evi-btn" data-fechar>Fechar</button>' + SEG);
  }
  window.evaInstalar = instalar;

  var ban = null, fechadoAgora = false;
  function esconderBanner(sessao) { if (ban) ban.classList.remove('on'); if (sessao) fechadoAgora = true; }
  function criarBanner() {
    if (window.EVA_INSTALADO || ban || document.body.dataset.semBanner !== undefined) return;
    ban = document.createElement('div'); ban.className = 'evi-ban';
    ban.innerHTML = '<img src="/icons/icon-192.png" alt=""><div><b>Instale o EVA RPG</b><small>' + (celular ? 'App no seu celular, em tela cheia' : 'Programa no seu computador') + '. Grátis e seguro.</small></div><button class="evi-go">Instalar</button><button class="evi-x" aria-label="Fechar">×</button>';
    document.body.appendChild(ban);
    ban.querySelector('.evi-go').onclick = instalar;
    ban.querySelector('.evi-x').onclick = function () { esconderBanner(true); };
  }
  function ocupado() { return ['loader', 'tour', 'evaIntro'].some(function (id) { var el = document.getElementById(id); return el && !el.classList.contains('hidden'); }) || !!ov; }
  addEventListener('DOMContentLoaded', function () {
    if (window.EVA_INSTALADO) return;
    setInterval(function () {
      if (fechadoAgora) return;
      criarBanner(); if (!ban) return;
      ban.classList.toggle('on', !ocupado());
    }, 1000);
  });
})();
