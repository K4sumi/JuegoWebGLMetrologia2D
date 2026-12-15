/* Metrología para niños: remaster web del juego de DarkRocky Studios.
   Las mecánicas, textos, audios y posiciones son los del original en Unity;
   ver README.md para la lista de bugs corregidos. */
(() => {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const W = 1920, H = 1080;
  const reducir = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ─────────────── Audio: un solo canal de voz ───────────────
     En el original cada objeto tenía su propio AudioSource y las voces se
     solapaban. Aquí una voz nueva siempre corta la anterior. */
  const DURACION = { // segundos, medidos de los clips originales
    "audio-menu-principal": 11.35, "primer-audio-juego-1": 4.22, "segundo-audio-juego-1": 19.15,
    "primer-audio-juego-2": 4.42, "segundo-audio-juego-2": 28.63, "primer-audio-juego-3": 2.76,
    "segundo-audio-juego-3": 14.76,
  };
  const voz = new Audio();
  voz.preload = "auto";
  let silencio = localStorage.getItem("mpn-silencio") === "1";
  let volumen = parseFloat(localStorage.getItem("mpn-volumen") ?? "0.8");
  if (!(volumen >= 0 && volumen <= 1)) volumen = 0.8;

  /* Volumen: en iPhone/iPad el volumen de <audio> es de solo lectura, así que
     la voz pasa por un nodo de ganancia de Web Audio. Se crea dentro del
     primer gesto del usuario (si no, el navegador lo deja suspendido). */
  let ctx = null, ganancia = null;
  function aplicarVolumen() {
    const v = silencio ? 0 : volumen;
    if (ganancia) ganancia.gain.setTargetAtTime(v, ctx.currentTime, 0.03);
    else voz.volume = v;
  }
  function prepararWebAudio() {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC || location.protocol === "file:") return; // en file:// Web Audio silencia el <audio>
    if (!ctx) {
      try {
        ctx = new AC();
        ganancia = ctx.createGain();
        ctx.createMediaElementSource(voz).connect(ganancia).connect(ctx.destination);
        voz.volume = 1;
      } catch { ctx = ganancia = null; }
    }
    if (ctx && ctx.state !== "running") ctx.resume().catch(() => {});
    aplicarVolumen();
  }
  addEventListener("pointerdown", prepararWebAudio, { passive: true });
  addEventListener("keydown", prepararWebAudio);
  aplicarVolumen();

  function decir(clip) {
    voz.pause();
    voz.src = `assets/audio/${clip}.m4a`;
    voz.currentTime = 0;
    voz.play().catch(() => {});
  }
  function callar() { voz.pause(); }
  // Espera a que termine el clip actual (o su duración conocida si el navegador no lo reprodujo).
  function terminar(clip, token) {
    return new Promise(res => {
      const max = (DURACION[clip] ?? 5) * 1000 + 600;
      const t = setTimeout(fin, max);
      function fin() { clearTimeout(t); voz.removeEventListener("ended", fin); res(); }
      voz.addEventListener("ended", fin);
      token.onCancel(fin);
    });
  }
  // Desbloquea el audio en iOS/Android dentro de un gesto del usuario.
  function desbloquearAudio() {
    if (voz.dataset.ok) return;
    voz.dataset.ok = "1";
    voz.src = "assets/audio/primer-audio-juego-3.m4a";
    voz.muted = true;
    voz.play().then(() => { voz.pause(); voz.muted = false; }).catch(() => { voz.muted = false; });
  }

  /* ─────────────── Escalado del escenario ─────────────── */
  const marco = $("#marco"), stage = $("#stage");
  let escala = 1, ox = 0, oy = 0;
  function ajustar() {
    const vw = innerWidth, vh = innerHeight;
    escala = Math.min(vw / W, vh / H);
    ox = (vw - W * escala) / 2;
    oy = (vh - H * escala) / 2;
    stage.style.transform = `translate(${ox}px, ${oy}px) scale(${escala})`;
    marco.scrollTop = marco.scrollLeft = stage.scrollTop = stage.scrollLeft = 0;
    document.documentElement.style.setProperty("--escala", escala);
    // Los controles de sonido van en la franja que sobre (abajo o a los lados)
    // para no tapar el juego; si no sobra nada, el deslizador se pliega.
    document.body.dataset.ajustes = oy >= 64 ? "abajo" : ox >= 64 ? "lado" : "plegado";
    revisarOrientacion();
  }
  addEventListener("resize", ajustar);
  const aEscenario = (cx, cy) => ({ x: (cx - ox) / escala, y: (cy - oy) / escala });

  /* ─────────────── Celular en vertical ─────────────── */
  const girar = $("#girar");
  let seguirAsi = false;
  function revisarOrientacion() {
    const vertical = innerHeight > innerWidth * 1.05;
    const tactil = matchMedia("(pointer: coarse)").matches;
    girar.hidden = !(vertical && tactil && !seguirAsi && escenaActual !== "registro");
  }
  $("#btn-seguir").addEventListener("click", () => { seguirAsi = true; revisarOrientacion(); });
  addEventListener("orientationchange", () => { seguirAsi = false; setTimeout(ajustar, 250); });

  /* ─────────────── Escenas y transición ─────────────── */
  let escenaActual = "registro";
  let tokenEscena = nuevoToken();
  const barrido = $("#barrido");

  function nuevoToken() {
    const fns = [];
    return {
      cancelado: false,
      onCancel(fn) { fns.push(fn); },
      cancelar() { this.cancelado = true; fns.splice(0).forEach(f => f()); },
    };
  }
  const esperar = (ms, token) => new Promise(res => {
    const t = setTimeout(res, ms);
    token?.onCancel(() => { clearTimeout(t); res(); });
  });

  async function barrer(fn) {
    if (reducir || !CSS.supports("(mask: conic-gradient(#000 0deg, transparent 0))") && !CSS.supports("(-webkit-mask: conic-gradient(#000 0deg, transparent 0))")) {
      fn(); return;
    }
    barrido.className = "barrido cubrir";
    await new Promise(r => setTimeout(r, 380));
    fn();
    barrido.className = "barrido descubrir";
    await new Promise(r => setTimeout(r, 400));
    barrido.className = "barrido";
  }

  function ir(nombre) {
    barrer(() => mostrar(nombre));
  }

  function mostrar(nombre) {
    tokenEscena.cancelar();
    tokenEscena = nuevoToken();
    callar();
    escenaActual = nombre;
    document.body.dataset.scene = nombre;

    const enJuego = nombre !== "registro";
    $("#registro").hidden = enJuego;
    marco.hidden = !enJuego;
    $$(".escena").forEach(s => { s.hidden = s.id !== nombre; });
    const sec = $("#" + nombre);
    if (sec) {
      const bg = sec.dataset.bg;
      marco.style.setProperty("--fondo-escena", bg ? `url("${bg}")` : "none");
      marco.style.setProperty("--color-escena", bg ? "#0f1b2d" : "#e9eef5");
    }
    if (enJuego) ajustar();
    INICIO[nombre]?.(tokenEscena);
    const foco = sec?.querySelector("button");
    if (foco && enJuego) foco.focus({ preventScroll: true });
    if (enJuego) ajustar();
  }

  /* ─────────────── Miss Minutes ─────────────── */
  const omitir = $("#btn-omitir");
  let introActiva = null;

  function verMM(el) { el.classList.remove("saliendo"); void el.offsetWidth; el.classList.add("visible"); }
  function ocultarMM(el) { if (el.classList.contains("visible")) { el.classList.remove("visible"); el.classList.add("saliendo"); } }
  function limpiarIntro(cont) { $$(".mm, .nube", cont).forEach(el => el.classList.remove("visible", "saliendo")); }

  /* Secuencia de instrucciones de cada juego, igual a la del original:
     Miss Minutes aparece con el globo y el primer audio; luego cambia de pose
     para el segundo audio y se encoge al terminar. */
  async function intro(nombre, token, { espera = 1300, clip1, clip2 }) {
    const cont = $(`[data-intro="${nombre}"]`);
    const a = $(".mm--a", cont), b = $(".mm--b", cont), nube = $(".nube", cont);
    limpiarIntro(cont);
    const yo = {};
    introActiva = yo;
    omitir.hidden = !clip2;
    const vigente = () => !token.cancelado && introActiva === yo;

    await esperar(espera, token);
    if (!vigente()) return;
    verMM(a);
    await esperar(350, token);
    if (!vigente()) return;
    verMM(nube);
    decir(clip1);
    await terminar(clip1, token);
    if (!vigente()) return;
    if (clip2) {
      ocultarMM(nube);
      if (b) { ocultarMM(a); verMM(b); }
      decir(clip2);
      await terminar(clip2, token);
      if (!vigente()) return;
    }
    cerrarIntro(cont);
  }
  function cerrarIntro(cont) {
    $$(".mm, .nube", cont).forEach(ocultarMM);
    omitir.hidden = true;
    introActiva = null;
  }
  function saltarIntro() {
    const sec = $("#" + escenaActual);
    const cont = sec && $(".mm-intro", sec);
    if (!cont || !introActiva) return;
    introActiva = null;
    callar();
    cerrarIntro(cont);
  }
  omitir.addEventListener("click", saltarIntro);
  $("#btn-volver").addEventListener("click", () => ir("menu"));

  /* ─────────────── Registro (PlayFab, igual que el original) ─────────────── */
  const TITLE = "8D525";
  const API = `https://${TITLE.toLowerCase()}.playfabapi.com/Client/`;
  const form = $("#form-registro"), aviso = $("#aviso"), btnEntrar = $("#btn-entrar");
  const fNombre = $("#f-nombre"), fCorreo = $("#f-correo"), fClave = $("#f-clave");

  fNombre.value = localStorage.getItem("mpn-nombre") || "";
  fCorreo.value = localStorage.getItem("mpn-correo") || "";

  function avisar(txt, tipo = "error") { aviso.textContent = txt; aviso.dataset.tipo = tipo; }

  async function playfab(metodo, cuerpo) {
    const r = await fetch(API + metodo, {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-PlayFabSDK": "MetrologiaWeb-1.0" },
      body: JSON.stringify({ TitleId: TITLE, ...cuerpo }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.code !== 200) throw j;
    return j.data;
  }

  // PlayFab exige un Username de 3 a 20 letras o números; el original mandaba
  // el nombre tal cual y con espacios o tildes el registro fallaba sin avisar.
  function usuarioDesde(nombre, extra = "") {
    let u = nombre.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]/g, "");
    if (u.length < 3) u = (u + "jugador").slice(0, 8);
    return (u.slice(0, 20 - extra.length) + extra);
  }

  function mensajeError(e) {
    const det = e?.errorDetails ? Object.keys(e.errorDetails).join(" ") : "";
    switch (e?.error) {
      case "InvalidEmailOrPassword": return "Ese correo ya tiene cuenta y la contraseña no coincide. Revísala e inténtalo otra vez.";
      case "EmailAddressNotAvailable": return "Ese correo ya tiene cuenta y la contraseña no coincide. Revísala e inténtalo otra vez.";
      case "InvalidEmailAddress": return "Ese correo no es válido. Escríbelo como nombre@correo.com.";
      case "InvalidPassword": return "La contraseña debe tener entre 6 y 100 caracteres.";
      case "InvalidParams":
        if (/Password/.test(det)) return "La contraseña debe tener entre 6 y 100 caracteres.";
        if (/Email/.test(det)) return "Ese correo no es válido. Escríbelo como nombre@correo.com.";
        return "Revisa los datos: hay un campo que no es válido.";
      case "APIClientRequestRateLimitExceeded": return "Demasiados intentos seguidos. Espera un minuto e inténtalo de nuevo.";
      default: return e?.errorMessage ? `No se pudo entrar: ${e.errorMessage}` : "No hay conexión con el servidor. Revisa tu internet e inténtalo de nuevo.";
    }
  }

  form.addEventListener("submit", async ev => {
    ev.preventDefault();
    desbloquearAudio();
    const nombre = fNombre.value.trim(), correo = fCorreo.value.trim(), clave = fClave.value;
    [fNombre, fCorreo, fClave].forEach(f => f.removeAttribute("aria-invalid"));

    const faltan = [[fNombre, nombre], [fCorreo, correo], [fClave, clave]].filter(([, v]) => !v);
    if (faltan.length) {
      faltan.forEach(([f]) => f.setAttribute("aria-invalid", "true"));
      faltan[0][0].focus();
      return avisar("Por favor, regístrate: completa los tres campos.");
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) {
      fCorreo.setAttribute("aria-invalid", "true"); fCorreo.focus();
      return avisar("Ese correo no es válido. Escríbelo como nombre@correo.com.");
    }
    if (clave.length < 6) {
      fClave.setAttribute("aria-invalid", "true"); fClave.focus();
      return avisar("La contraseña debe tener al menos 6 caracteres.");
    }

    btnEntrar.setAttribute("aria-busy", "true");
    avisar("Conectando…", "ok");
    localStorage.setItem("mpn-nombre", nombre);
    localStorage.setItem("mpn-correo", correo);
    try {
      try {
        await playfab("LoginWithEmailAddress", { Email: correo, Password: clave });
        avisar(`¡Hola de nuevo, ${nombre}!`, "ok");
      } catch (e) {
        if (e?.error !== "AccountNotFound") throw e;
        let intento = 0;
        for (;;) {
          try {
            await playfab("RegisterPlayFabUser", {
              Email: correo, Password: clave,
              ...(nombre.length >= 3 ? { DisplayName: nombre.slice(0, 25) } : {}),
              Username: usuarioDesde(nombre, intento ? String(Math.floor(Math.random() * 9000) + 1000) : ""),
              RequireBothUsernameAndEmail: true,
            });
            break;
          } catch (er) {
            if (er?.error === "UsernameNotAvailable" && intento++ < 3) continue;
            throw er;
          }
        }
        avisar("Enhorabuena, te registraste correctamente", "ok");
      }
      fClave.value = "";
      await new Promise(r => setTimeout(r, 900));
      ir("menu");
    } catch (e) {
      avisar(mensajeError(e));
    } finally {
      btnEntrar.removeAttribute("aria-busy");
    }
  });

  /* ─────────────── Menú ─────────────── */
  $$("[data-ir]").forEach(b => b.addEventListener("click", () => ir(b.dataset.ir)));

  const INICIO = {
    menu(token) {
      omitir.hidden = true;
      // Como en el original, Miss Minutes se presenta solo la primera vez.
      if (sessionStorage.getItem("mpn-saludo")) { limpiarIntro($('[data-intro="menu"]')); return; }
      sessionStorage.setItem("mpn-saludo", "1");
      intro("menu", token, { espera: 1500, clip1: "audio-menu-principal" });
    },
    juego1: iniciarJuego1,
    juego2: iniciarJuego2,
    juego3: iniciarJuego3,
  };

  /* ─────────────── Juego 1: agua ───────────────
     Jarrita de 50 L. «+5L» pasa 5 L de la jarrita al vaso elegido (vasito
     hasta 20 L, vasote hasta 30 L); «−5L» los devuelve. */
  const J1 = { sel: 0, jarra: 50, vasito: 0, vasote: 0 };
  const TOPE = { jarra: 50, vasito: 20, vasote: 30 };
  const segBtns = $$(".segmento [role=radio]");

  function pintarJ1(cambio) {
    for (const k of ["jarra", "vasito", "vasote"]) {
      const id = k === "jarra" ? "jarrita" : k;
      $(`#a-${id} i`).style.setProperty("--nivel", J1[k] / TOPE[k]);
      const l = $(`#l-${id}`);
      const txt = `${J1[k]}L`;
      if (l.textContent !== txt) {
        l.textContent = txt;
        if (cambio) { l.classList.remove("pop"); void l.offsetWidth; l.classList.add("pop"); }
      }
    }
    segBtns.forEach(b => b.setAttribute("aria-checked", String(+b.dataset.vaso === J1.sel)));
    $("#r-vasito").classList.toggle("elegido", J1.sel === 1);
    $("#r-vasote").classList.toggle("elegido", J1.sel === 2);
  }
  function sacudir(el) { el.classList.remove("sacudir", "avisar"); void el.offsetWidth; el.classList.add(el.classList.contains("segmento") ? "avisar" : "sacudir"); }

  function mover(dir) {
    const k = J1.sel === 1 ? "vasito" : J1.sel === 2 ? "vasote" : null;
    if (!k) { sacudir($(".segmento")); $("#j1-estado").textContent = "Primero elige el vasito o el vasote."; return; }
    if (dir > 0) {
      if (J1[k] + 5 > TOPE[k] || J1.jarra < 5) { sacudir($(`#r-${k}`)); $("#j1-estado").textContent = `El ${k} ya está lleno.`; return; }
      J1[k] += 5; J1.jarra -= 5;
    } else {
      if (J1[k] < 5) { sacudir($(`#r-${k}`)); $("#j1-estado").textContent = `El ${k} está vacío.`; return; }
      J1[k] -= 5; J1.jarra += 5;
    }
    $("#j1-estado").textContent = `Vasito ${J1.vasito} litros, vasote ${J1.vasote} litros, jarrita ${J1.jarra} litros.`;
    pintarJ1(true);
  }
  $("#j1-mas").addEventListener("click", () => mover(+1));
  $("#j1-menos").addEventListener("click", () => mover(-1));
  segBtns.forEach(b => b.addEventListener("click", () => { J1.sel = +b.dataset.vaso; pintarJ1(); }));
  $$(".recipiente[data-vaso]").forEach(r => r.addEventListener("click", () => { J1.sel = +r.dataset.vaso; pintarJ1(); }));

  function iniciarJuego1(token) {
    Object.assign(J1, { sel: 0, jarra: 50, vasito: 0, vasote: 0 });
    pintarJ1();
    intro("juego1", token, { clip1: "primer-audio-juego-1", clip2: "segundo-audio-juego-1" });
  }

  /* ─────────────── Juego 2: barras ───────────────
     Cada botón crea una barra (40, 30, 20 o 10 cm) en el centro; se arrastra
     a uno de los 3 espacios y «Sumar» da el total. En el original, al quitar
     una barra su valor seguía contando: aquí cada espacio vale lo que tiene. */
  const PX_CM = 10.82; // 40 cm = 433 px, como en el original
  const COLOR = { 40: "#b691ff", 30: "#6fff79", 20: "#ff6161", 10: "#ffa652" };
  const capaBarras = $("#barras");
  const espacios = $$(".espacio").map(el => ({ el, barra: null }));
  const papelera = $("#papelera");
  const SPAWN = { x: 960, y: 815 };
  let barras = [];

  function rectEspacio(i) {
    const s = $$(".espacio")[i];
    return { x: parseFloat(s.style.left), y: parseFloat(s.style.top), w: 443, h: 69 };
  }

  function crearBarra(cm) {
    const el = document.createElement("div");
    const w = Math.round(cm * PX_CM);
    const apiladas = barras.filter(b => b.espacio == null && Math.abs(b.x + b.w / 2 - SPAWN.x) < 4).length;
    const b = { cm, el, w, x: SPAWN.x - w / 2, y: SPAWN.y - 28 - apiladas * 16, espacio: null };
    el.className = "barra nueva";
    el.style.setProperty("--c", COLOR[cm]);
    el.style.width = w + "px";
    el.setAttribute("role", "img");
    el.setAttribute("aria-label", `Barra de ${cm} centímetros`);
    el.innerHTML = `<span>${cm}</span>`;
    colocar(b);
    capaBarras.append(el);
    barras.push(b);
    arrastrable(b);
  }
  function colocar(b) { b.el.style.left = b.x + "px"; b.el.style.top = b.y + "px"; }

  function espacioBajo(cx, cy) {
    for (let i = 0; i < 3; i++) {
      const r = rectEspacio(i);
      if (cx >= r.x - 30 && cx <= r.x + r.w + 30 && cy >= r.y - 55 && cy <= r.y + r.h + 55) return i;
    }
    return null;
  }
  function sobrePapelera(cx, cy) {
    const r = { x: 6, y: 690, w: 290, h: 260 };
    return cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h;
  }

  function arrastrable(b) {
    const el = b.el;
    let dx = 0, dy = 0, activo = false;
    el.addEventListener("pointerdown", ev => {
      ev.preventDefault();
      el.setPointerCapture(ev.pointerId);
      const p = aEscenario(ev.clientX, ev.clientY);
      dx = p.x - b.x; dy = p.y - b.y; activo = true;
      el.classList.remove("soltar", "nueva");
      el.classList.add("arrastrando");
      capaBarras.append(el); // al frente
    });
    el.addEventListener("pointermove", ev => {
      if (!activo) return;
      const p = aEscenario(ev.clientX, ev.clientY);
      b.x = Math.max(-b.w / 2, Math.min(W - b.w / 2, p.x - dx));
      b.y = Math.max(0, Math.min(H - 60, p.y - dy));
      colocar(b);
      const cx = b.x + b.w / 2, cy = b.y + 28;
      const i = espacioBajo(cx, cy);
      $$(".espacio").forEach((s, k) => s.classList.toggle("encima", k === i));
      papelera.classList.toggle("lista", sobrePapelera(cx, cy));
    });
    const soltar = () => {
      if (!activo) return;
      activo = false;
      el.classList.remove("arrastrando");
      $$(".espacio").forEach(s => s.classList.remove("encima"));
      papelera.classList.remove("lista");
      const cx = b.x + b.w / 2, cy = b.y + 28;
      if (b.espacio != null) { espacios[b.espacio].barra = null; b.espacio = null; }
      if (sobrePapelera(cx, cy)) return tirar(b);
      const i = espacioBajo(cx, cy);
      if (i != null) {
        const otra = espacios[i].barra;
        if (otra && otra !== b) { // la que estaba vuelve a la mesa
          otra.espacio = null;
          otra.x = SPAWN.x - otra.w / 2; otra.y = SPAWN.y - 28;
          otra.el.classList.add("soltar"); colocar(otra);
        }
        const r = rectEspacio(i);
        espacios[i].barra = b; b.espacio = i;
        b.x = r.x; b.y = r.y + (r.h - 57) / 2;
        el.classList.add("soltar"); colocar(b);
      }
    };
    el.addEventListener("pointerup", soltar);
    el.addEventListener("pointercancel", soltar);
  }

  function tirar(b) {
    barras = barras.filter(x => x !== b);
    b.el.classList.add("adios");
    papelera.classList.remove("comer"); void papelera.offsetWidth; papelera.classList.add("comer");
    setTimeout(() => b.el.remove(), 380);
  }

  $$(".crear[data-cm]").forEach(btn => btn.addEventListener("click", () => crearBarra(+btn.dataset.cm)));
  $("#j2-sumar").addEventListener("click", () => {
    const total = espacios.reduce((s, e) => s + (e.barra ? e.barra.cm : 0), 0);
    const out = $("#j2-total");
    out.textContent = `${total}CM`;
    out.classList.remove("pop"); void out.offsetWidth; out.classList.add("pop");
  });

  function iniciarJuego2(token) {
    barras.forEach(b => b.el.remove());
    barras = [];
    espacios.forEach(e => { e.barra = null; });
    $("#j2-total").textContent = "0CM";
    intro("juego2", token, { clip1: "primer-audio-juego-2", clip2: "segundo-audio-juego-2" });
  }

  /* ─────────────── Juego 3: identifica ─────────────── */
  $$(".instrumento").forEach(btn => btn.addEventListener("click", () => {
    saltarIntro();
    $$(".instrumento").forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
    const n = $("#j3-nombre");
    n.textContent = btn.dataset.n;
    n.classList.remove("pop"); void n.offsetWidth; n.classList.add("pop");
    btn.classList.remove("bailar"); void btn.offsetWidth; btn.classList.add("bailar");
    decir(btn.dataset.a);
  }));

  function iniciarJuego3(token) {
    $("#j3-nombre").textContent = "";
    $$(".instrumento").forEach(b => b.setAttribute("aria-pressed", "false"));
    intro("juego3", token, { clip1: "primer-audio-juego-3", clip2: "segundo-audio-juego-3" });
  }

  /* ─────────────── Ajustes ─────────────── */
  const btnSonido = $("#btn-sonido"), barraVol = $("#vol");
  function pintarSonido() {
    const mudo = silencio || volumen === 0;
    const pct = Math.round(volumen * 100);
    btnSonido.setAttribute("aria-pressed", String(mudo));
    btnSonido.setAttribute("aria-label", mudo ? "Activar sonido" : "Silenciar");
    btnSonido.dataset.nivel = mudo ? "0" : volumen < 0.5 ? "1" : "2";
    barraVol.value = silencio ? 0 : pct;
    barraVol.style.setProperty("--p", (silencio ? 0 : pct) + "%");
    barraVol.setAttribute("aria-valuetext", mudo ? "Sin sonido" : `${pct} %`);
  }
  function guardarSonido() {
    localStorage.setItem("mpn-silencio", silencio ? "1" : "0");
    localStorage.setItem("mpn-volumen", String(volumen));
    aplicarVolumen();
    pintarSonido();
  }
  btnSonido.addEventListener("click", () => {
    if (silencio || volumen === 0) { silencio = false; if (volumen === 0) volumen = 0.6; }
    else silencio = true;
    guardarSonido();
  });
  barraVol.addEventListener("input", () => {
    volumen = barraVol.valueAsNumber / 100;
    silencio = false;
    guardarSonido();
  });
  pintarSonido();

  const btnPantalla = $("#btn-pantalla");
  const puedeFS = document.fullscreenEnabled || document.webkitFullscreenEnabled;
  if (!puedeFS) btnPantalla.hidden = true;
  btnPantalla.addEventListener("click", async () => {
    const d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement) {
      (d.exitFullscreen || d.webkitExitFullscreen).call(d);
    } else {
      const el = d.documentElement;
      await (el.requestFullscreen || el.webkitRequestFullscreen).call(el)?.catch?.(() => {});
      screen.orientation?.lock?.("landscape").catch(() => {});
    }
  });
  document.addEventListener("fullscreenchange", () => {
    btnPantalla.setAttribute("aria-label", document.fullscreenElement ? "Salir de pantalla completa" : "Pantalla completa");
    setTimeout(ajustar, 50);
  });

  // Atajo de teclado: Escape vuelve al menú desde un juego.
  addEventListener("keydown", e => {
    if (e.key === "Escape" && /^juego/.test(escenaActual) && !document.fullscreenElement) ir("menu");
  });

  // Precarga suave de las imágenes de las escenas.
  addEventListener("load", () => {
    ["metrologia.webp", "lab-agua.svg", "lab-barras.svg", "nube.svg", "nube-izq.svg", "miss-minutes-hello.webp", "boton.webp"]
      .forEach(n => { const i = new Image(); i.src = `assets/img/${n}`; });
  });

  mostrar("registro");
  // Atajo solo para pruebas locales: http://localhost/…#demo abre el menú sin registro.
  if (location.hash === "#demo" && /^(localhost|127\.0\.0\.1)$/.test(location.hostname)) ir("menu");
})();
