/*
  AUTENTICAÇÃO DO PORTAL — SUPORTE RH
  ---------------------------------------------------------------
  ATENÇÃO: esta é uma proteção apenas visual (lado do navegador).
  Como o site é estático e o repositório é público, qualquer pessoa
  com conhecimento técnico pode ler este arquivo e contornar a tela
  de login. A proteção real dos dados precisa estar nos sistemas
  (Google Apps Script) e no acesso ao repositório/hospedagem.

  COMO TROCAR A SENHA
  1. Abra a ferramenta "adm-coordenadora-gerar-hash.html" no navegador.
  2. Informe o usuário e a nova senha e copie o hash gerado.
  3. Substitua os valores de "usuario" e "senhaHash" abaixo.
  4. Salve, faça commit/push e atualize o CACHE_NAME em service-worker.js.
*/

(function () {
  "use strict";

  // ===================== CONFIGURAÇÃO =====================
  var AUTH = {
    usuario: "admin",
    // Hash SHA-256 de: salt + "|" + usuario + "|" + senha
    // A senha temporária foi informada separadamente. TROQUE ANTES DE PUBLICAR!
    senhaHash: "53104792878f07b3a9a54efbea78142e9a6841bd3c16de68b6d5561fc0024ac6",
    salt: "adm-coordenadora-med-service-v1",
    horasSessao: 12
  };

  var CHAVE_SESSAO = "adm_coordenadora_sessao";

  // ===================== SHA-256 (JavaScript puro) =====================
  var K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];

  function utf8Bytes(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) {
      var code = str.charCodeAt(i);
      if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
        var next = str.charCodeAt(i + 1);
        if (next >= 0xdc00 && next <= 0xdfff) {
          code = 0x10000 + ((code - 0xd800) << 10) + (next - 0xdc00);
          i++;
        }
      }
      if (code < 0x80) {
        out.push(code);
      } else if (code < 0x800) {
        out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
      } else if (code < 0x10000) {
        out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
      } else {
        out.push(
          0xf0 | (code >> 18),
          0x80 | ((code >> 12) & 0x3f),
          0x80 | ((code >> 6) & 0x3f),
          0x80 | (code & 0x3f)
        );
      }
    }
    return new Uint8Array(out);
  }

  function rotr(x, n) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256Hex(texto) {
    var bytes = utf8Bytes(texto);
    var len = bytes.length;
    var bitLen = len * 8;
    var paddedLen = (((len + 9 + 63) >> 6) << 6);
    var data = new Uint8Array(paddedLen);
    data.set(bytes);
    data[len] = 0x80;
    var view = new DataView(data.buffer);
    view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
    view.setUint32(paddedLen - 4, bitLen >>> 0, false);

    var h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    var h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    var w = new Uint32Array(64);

    for (var offset = 0; offset < paddedLen; offset += 64) {
      for (var i = 0; i < 16; i++) {
        w[i] = view.getUint32(offset + i * 4, false);
      }
      for (var j = 16; j < 64; j++) {
        var s0 = rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3);
        var s1 = rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
        w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
      }

      var a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (var t = 0; t < 64; t++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var temp1 = (h + S1 + ch + K[t] + w[t]) >>> 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (S0 + maj) >>> 0;

        h = g; g = f; f = e;
        e = (d + temp1) >>> 0;
        d = c; c = b; b = a;
        a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    return [h0, h1, h2, h3, h4, h5, h6, h7].map(function (n) {
      return ("00000000" + n.toString(16)).slice(-8);
    }).join("");
  }

  function normalizarUsuario(usuario) {
    return String(usuario || "").trim().toLowerCase();
  }

  function hashSenha(usuario, senha) {
    return sha256Hex(AUTH.salt + "|" + normalizarUsuario(usuario) + "|" + String(senha || ""));
  }

  // ===================== SESSÃO =====================
  function lerStorage(tipo) {
    try {
      var bruto = window[tipo].getItem(CHAVE_SESSAO);
      if (!bruto) return null;
      var dados = JSON.parse(bruto);
      if (!dados || typeof dados.exp !== "number" || Date.now() > dados.exp) {
        window[tipo].removeItem(CHAVE_SESSAO);
        return null;
      }
      return dados;
    } catch (erro) {
      return null;
    }
  }

  function isAuthenticated() {
    return Boolean(lerStorage("localStorage") || lerStorage("sessionStorage"));
  }

  function salvarSessao(lembrar) {
    var dados = JSON.stringify({
      usuario: AUTH.usuario,
      exp: Date.now() + AUTH.horasSessao * 60 * 60 * 1000
    });
    try {
      window.localStorage.removeItem(CHAVE_SESSAO);
      window.sessionStorage.removeItem(CHAVE_SESSAO);
      if (lembrar) {
        window.localStorage.setItem(CHAVE_SESSAO, dados);
      } else {
        window.sessionStorage.setItem(CHAVE_SESSAO, dados);
      }
    } catch (erro) {
      // Sem armazenamento disponível: sessão não persiste.
    }
  }

  function limparSessao() {
    try { window.localStorage.removeItem(CHAVE_SESSAO); } catch (erro) {}
    try { window.sessionStorage.removeItem(CHAVE_SESSAO); } catch (erro) {}
  }

  function login(usuario, senha, lembrar) {
    var usuarioOk = normalizarUsuario(usuario) === normalizarUsuario(AUTH.usuario);
    var senhaOk = hashSenha(usuario, senha) === AUTH.senhaHash;

    if (!usuarioOk || !senhaOk) {
      return { ok: false, erro: "Usuário ou senha inválidos." };
    }

    salvarSessao(Boolean(lembrar));
    return { ok: true, usuario: AUTH.usuario };
  }

  function logout(redirecionar) {
    limparSessao();
    if (redirecionar !== false) {
      window.location.replace("./login.html");
    }
  }

  // ===================== PROTEÇÃO DA PÁGINA =====================
  var paginaPublica = document.documentElement.hasAttribute("data-auth-public");

  if (!paginaPublica && !isAuthenticated()) {
    var arquivoAtual = window.location.pathname.split("/").pop() || "index.html";
    var proximo = arquivoAtual + window.location.search + window.location.hash;
    document.documentElement.style.display = "none";
    window.location.replace("./login.html?next=" + encodeURIComponent(proximo));
    return;
  }

  // ===================== BOTÃO "SAIR" =====================
  function injetarBotaoSair() {
    if (paginaPublica) return;
    if (document.getElementById("adm-auth-style")) return;

    var estilo = document.createElement("style");
    estilo.id = "adm-auth-style";
    estilo.textContent =
      ".adm-logout-btn{margin-left:10px;padding:7px 12px;border:1px solid rgba(255,255,255,.3);" +
      "border-radius:8px;background:rgba(255,255,255,.10);color:#fff;" +
      "font:700 12px/1 Arial,Helvetica,sans-serif;letter-spacing:.3px;cursor:pointer;flex-shrink:0;}" +
      ".adm-logout-btn:hover{background:rgba(255,255,255,.22);}" +
      "@media (max-width:600px){.header{gap:8px;}.adm-logout-btn{padding:6px 9px;font-size:11px;}" +
      ".header .header-info{display:none;}}";
    document.head.appendChild(estilo);

    var header = document.querySelector("header");
    if (!header || header.querySelector("[data-logout]")) return;

    var botao = document.createElement("button");
    botao.type = "button";
    botao.className = "adm-logout-btn";
    botao.setAttribute("data-logout", "");
    botao.setAttribute("aria-label", "Sair do portal");
    botao.textContent = "Sair";
    botao.addEventListener("click", function () {
      logout(true);
    });
    header.appendChild(botao);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", injetarBotaoSair);
  } else {
    injetarBotaoSair();
  }

  // Se a página voltar do cache do navegador (botão Voltar) sem sessão, vai para o login.
  window.addEventListener("pageshow", function (evento) {
    if (paginaPublica) return;
    if (evento.persisted && !isAuthenticated()) {
      logout(true);
    }
  });

  // API usada pela página de login.
  window.AdmAuth = {
    config: {
      usuario: AUTH.usuario,
      salt: AUTH.salt,
      horasSessao: AUTH.horasSessao
    },
    login: login,
    logout: logout,
    isAuthenticated: isAuthenticated,
    hashSenha: hashSenha,
    sha256Hex: sha256Hex
  };
})();
