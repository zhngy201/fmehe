'use client';
// @ts-nocheck
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';

const PAL = ['#FFD700','#FF3B5C','#FF7AB8','#4FD8FF','#B77CFF','#FFF08A','#FF9F43','#5CFFB8'];
const BLESS = ['新年快乐','万事如意','心想事成','大吉大利','阖家幸福'];
const LUCKY = [
  '🧧 新年第一签：资源满满，下载不卡',
  '🎉 新年第一签：文章篇篇爆，文件秒秒传',
  '✨ 新年第一签：代码不报错，部署一次绿',
  '🌟 新年第一签：所愿皆所得，所行化坦途',
];

const tpc = new Map();
const tic = new Map();

let ac = null;
let master = null;
let boomCount = 0;
const buffers = { boom: [], rise: [], tick: [] };
let soundsLoaded = false;
let loadingSounds = false;

function audio() {
  if (typeof window === 'undefined') return null;
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ac = new C();
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -12;
    comp.knee.value = 6;
    comp.ratio.value = 4;
    comp.attack.value = 0.003;
    comp.release.value = 0.15;
    const mg = ac.createGain();
    mg.gain.value = 0.9;
    comp.connect(mg);
    mg.connect(ac.destination);
    master = comp;
  }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}

function out(c) {
  return master || c.destination;
}

async function loadSounds() {
  if (soundsLoaded || loadingSounds) return;
  loadingSounds = true;
  const c = audio();
  if (!c) { loadingSounds = false; return; }

  const list = [
    ['boom', ['/sounds/boom1.mp3','/sounds/boom2.mp3','/sounds/boom3.mp3']],
    ['rise', ['/sounds/rise1.mp3']],
    ['tick', ['/sounds/tick.mp3']],
  ];

  for (const [name, urls] of list) {
    for (const url of urls) {
      try {
        const res = await fetch(url);
        if (!res.ok) continue;
        const ab = await res.arrayBuffer();
        const buf = await c.decodeAudioData(ab);
        buffers[name].push(buf);
      } catch {}
    }
  }
  soundsLoaded = buffers.boom.length > 0;
  loadingSounds = false;
}

function playBuf(name, opts = {}) {
  const c = audio();
  if (!c) return false;
  const arr = buffers[name];
  if (!arr || !arr.length) return false;

  const src = c.createBufferSource();
  src.buffer = arr[Math.floor(Math.random() * arr.length)];
  src.playbackRate.value = opts.rate ?? (0.92 + Math.random() * 0.16);

  const g = c.createGain();
  g.gain.value = opts.gain ?? 0.6;

  if (c.createStereoPanner) {
    const p = c.createStereoPanner();
    p.pan.value = opts.pan ?? 0;
    src.connect(p);
    p.connect(g);
  } else {
    src.connect(g);
  }
  g.connect(out(c));
  src.start(c.currentTime + (opts.delay ?? 0));
  return true;
}

function sTick() {
  if (playBuf('tick', { gain: 0.5, rate: 1 })) return;
  const c = audio(); if (!c) return;
  const t = c.currentTime;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(1300, t);
  o.frequency.exponentialRampToValueAtTime(720, t + 0.025);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(0.055, t + 0.003);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.065);
  o.connect(g);
  g.connect(out(c));
  o.start(t);
  o.stop(t + 0.08);
}

function sRise(pan = 0) {
  if (playBuf('rise', { gain: 0.35, pan, rate: 0.9 + Math.random() * 0.2 })) return;
  const c = audio(); if (!c) return;
  const t = c.currentTime;
  const dest = out(c);
  let dest2 = dest;
  if (c.createStereoPanner) {
    const p = c.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan + 0.25));
    p.connect(dest);
    dest2 = p;
  }

  const dur = 0.55 + Math.random() * 0.15;
  const len = Math.floor(c.sampleRate * (dur + 0.15));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

  {
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3;
    bp.frequency.setValueAtTime(380, t);
    bp.frequency.exponentialRampToValueAtTime(2600, t + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.035, t + 0.1);
    g.gain.linearRampToValueAtTime(0.02, t + dur - 0.05);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(dest);
    src.start(t); src.stop(t + dur + 0.1);
  }

  {
    const src = c.createBufferSource();
    src.buffer = buf;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 5;
    bp.frequency.setValueAtTime(420, t);
    bp.frequency.exponentialRampToValueAtTime(2900, t + dur);
    const lfo = c.createOscillator();
    const lg = c.createGain();
    lfo.type = 'sine';
    lfo.frequency.value = 18 + Math.random() * 8;
    lg.gain.value = 60;
    lfo.connect(lg); lg.connect(bp.frequency);
    lfo.start(t); lfo.stop(t + dur + 0.1);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.022, t + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(dest2);
    src.start(t); src.stop(t + dur + 0.1);
  }

  {
    const src = c.createBufferSource();
    src.buffer = buf;
    const hp = c.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5000;
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.008, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(hp); hp.connect(g); g.connect(dest);
    src.start(t); src.stop(t + dur + 0.1);
  }
}

function sBoom(pan = 0) {
  if (boomCount >= 5) return;
  boomCount++;

  const ok = playBuf('boom', {
    gain: 0.55 + Math.random() * 0.25,
    pan,
    rate: 0.9 + Math.random() * 0.2,
  });

  if (!ok) {
    const c = audio();
    if (!c) { boomCount--; return; }
    const t = c.currentTime;
    const dest = out(c);
    const rnd = Math.random;

    let destL = dest, destR = dest;
    if (c.createStereoPanner) {
      const pL = c.createStereoPanner();
      pL.pan.value = Math.max(-1, pan - 0.15);
      pL.connect(dest);
      const pR = c.createStereoPanner();
      pR.pan.value = Math.min(1, pan + 0.15);
      pR.connect(dest);
      destL = pL;
      destR = pR;
    }

    const bassFreqs = [42, 68, 105];
    const bassGains = [0.28, 0.22, 0.16];
    const bassDur = 0.55 + rnd() * 0.2;
    bassFreqs.forEach((f, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(f * (0.9 + rnd() * 0.2), t);
      o.frequency.exponentialRampToValueAtTime(f * 0.45, t + bassDur);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(bassGains[i], t + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, t + bassDur);
      o.connect(g);
      g.connect(i === 0 ? dest : (i % 2 === 0 ? destL : destR));
      o.start(t);
      o.stop(t + bassDur + 0.05);
    });

    {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(140 + rnd() * 40, t);
      o.frequency.exponentialRampToValueAtTime(50, t + 0.35);
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.14, t + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.4);
      o.connect(g); g.connect(dest);
      o.start(t); o.stop(t + 0.42);
    }

    {
      const len = Math.floor(c.sampleRate * 0.06);
      const nbuf = c.createBuffer(1, len, c.sampleRate);
      const nd = nbuf.getChannelData(0);
      for (let i = 0; i < len; i++) nd[i] = rnd() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = nbuf;
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3000 + rnd() * 1500;
      const g = c.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.18, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      src.connect(hp); hp.connect(g); g.connect(dest);
      src.start(t); src.stop(t + 0.07);
    }

    {
      const len = Math.floor(c.sampleRate * 1.0);
      const nbuf = c.createBuffer(1, len, c.sampleRate);
      const nd = nbuf.getChannelData(0);
      for (let i = 0; i < len; i++) nd[i] = rnd() * 2 - 1;

      [destL, destR].forEach((d2, idx) => {
        const src = c.createBufferSource();
        src.buffer = nbuf;
        const lp = c.createBiquadFilter();
        lp.type = 'lowpass';
        lp.Q.value = 0.8;
        const sf = 4500 + (idx === 0 ? 800 : -800) + rnd() * 500;
        lp.frequency.setValueAtTime(sf, t);
        lp.frequency.exponentialRampToValueAtTime(320 + rnd() * 80, t + 0.55 + rnd() * 0.15);
        const g = c.createGain();
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(0.22, t + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.75 + rnd() * 0.2);
        src.connect(lp); lp.connect(g); g.connect(d2);
        src.start(t + (idx === 0 ? 0 : 0.012));
        src.stop(t + 1.0);
      });
    }

    const pops = 6 + Math.floor(rnd() * 6);
    for (let i = 0; i < pops; i++) {
      const dt = 0.05 + rnd() * 0.7;
      const at = t + dt;
      const len = Math.floor(c.sampleRate * (0.03 + rnd() * 0.04));
      const pb = c.createBuffer(1, len, c.sampleRate);
      const pd = pb.getChannelData(0);
      for (let j = 0; j < len; j++) pd[j] = rnd() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = pb;
      const hp = c.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 2400 + rnd() * 2800;
      const g = c.createGain();
      const amp = 0.07 * (1 - dt * 0.75) * (0.6 + rnd() * 0.5);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(Math.max(0.008, amp), at + 0.003);
      g.gain.exponentialRampToValueAtTime(0.0001, at + 0.02 + rnd() * 0.04);
      src.connect(hp); hp.connect(g); g.connect(i % 2 === 0 ? destL : destR);
      src.start(at); src.stop(at + 0.08);
    }

    {
      const len = Math.floor(c.sampleRate * 1.8);
      const nbuf = c.createBuffer(1, len, c.sampleRate);
      const nd = nbuf.getChannelData(0);
      for (let i = 0; i < len; i++) nd[i] = rnd() * 2 - 1;
      const src = c.createBufferSource();
      src.buffer = nbuf;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 3500 + rnd() * 1500;
      bp.Q.value = 1.5;
      const g = c.createGain();
      const delay = 0.25 + rnd() * 0.15;
      g.gain.setValueAtTime(0, t + delay);
      g.gain.linearRampToValueAtTime(0.035, t + delay + 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + delay + 1.6);
      src.connect(bp); bp.connect(g); g.connect(dest);
      src.start(t + delay); src.stop(t + delay + 1.8);
    }
  }

  setTimeout(() => { boomCount = Math.max(0, boomCount - 1); }, 900);
}

function textImages(text, w, h, cx, cy, cd) {
  const k = text+'|'+w+'|'+h+'|'+Math.round(cx)+'|'+Math.round(cy)+(cd?'c':'b');
  const hit = tic.get(k); if (hit) return hit;
  const mw = cd ? Math.min(w*0.42,460) : Math.min(w*0.68,720);
  const fs = cd ? Math.min(mw,360) : Math.min(mw/Math.max(1,text.length),122);
  const f = `900 ${fs}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;

  const sh = document.createElement('canvas');
  sh.width = w; sh.height = h;
  const s = sh.getContext('2d');
  if (!s) return null;
  s.font = f; s.textAlign = 'center'; s.textBaseline = 'middle';
  if (cd) {
    s.fillStyle = '#FFF'; s.fillText(text,cx,cy);
    s.fillStyle = '#FFD700'; s.globalAlpha = 0.65; s.fillText(text,cx,cy); s.globalAlpha = 1;
  } else {
    const g = s.createLinearGradient(cx-fs*text.length*0.5,cy,cx+fs*text.length*0.5,cy);
    g.addColorStop(0,'#FFE8A3'); g.addColorStop(0.3,'#FFD700');
    g.addColorStop(0.65,'#FF7AB8'); g.addColorStop(1,'#B77CFF');
    s.fillStyle = g; s.fillText(text,cx,cy);
  }

  const gl = document.createElement('canvas');
  gl.width = w; gl.height = h;
  const gc = gl.getContext('2d');
  if (!gc) return null;
  gc.font = f; gc.textAlign = 'center'; gc.textBaseline = 'middle';
  gc.shadowColor = cd ? '#FF8A00' : '#FFB700';
  gc.shadowBlur = fs * (cd ? 0.65 : 0.55);
  gc.fillStyle = cd ? '#FF9F43' : '#FFD700';
  gc.fillText(text,cx,cy); gc.fillText(text,cx,cy);

  const r = { sharp: sh, glow: gl };
  tic.set(k, r);
  return r;
}

function textPoints(text, w, h, cx, cy, cd) {
  const k = text+'|'+w+'|'+h+'|'+Math.round(cx)+'|'+Math.round(cy)+(cd?'c':'b');
  const hit = tpc.get(k); if (hit) return hit;
  const mw = cd ? Math.min(w*0.42,460) : Math.min(w*0.68,720);
  const fs = cd ? Math.min(mw,360) : Math.min(mw/Math.max(1,text.length),122);
  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const c = off.getContext('2d');
  if (!c) return [];
  c.fillStyle = '#fff';
  c.font = `900 ${fs}px "PingFang SC","Microsoft YaHei","Noto Sans SC",sans-serif`;
  c.textAlign = 'center'; c.textBaseline = 'middle';
  c.fillText(text,cx,cy);

  const d = c.getImageData(0,0,w,h).data;
  const st = cd ? 4 : 3;
  const raw = [];
  for (let y=0; y<h; y+=st)
    for (let x=0; x<w; x+=st)
      if (d[(y*w+x)*4+3] > 90) raw.push({x,y});

  const lim = cd ? (w < 640 ? 140 : 220) : (w < 640 ? 320 : 480);
  let pts = raw;
  if (raw.length > lim) {
    pts = [];
    const r = raw.length / lim;
    for (let i=0; i<lim; i++) pts.push(raw[Math.floor(i*r)]);
  }
  tpc.set(k, pts);
  return pts;
}

export default function DownloadPage() {
  const [apps, setApps] = useState([]);
  const [clicked, setClicked] = useState(false);
  const [celebrating, setCelebrating] = useState(false);
  const [cd, setCd] = useState({d:0,h:0,m:0,s:0});
  const [banner, setBanner] = useState('');
  const [isJan1, setIsJan1] = useState(false);
  const [egg, setEgg] = useState(false);
  const [previewNum, setPreviewNum] = useState(null);
  const [soundOn, setSoundOn] = useState(true);

  const canvasRef = useRef(null);
  const contentRef = useRef(null);
  const startedRef = useRef(false);
  const triggeredRef = useRef(false);
  const lastSecRef = useRef(-1);
  const previewRef = useRef(false);
  const previewTimers = useRef([]);
  const midnightTimers = useRef([]);
  const soundRef = useRef(true);

  const S = useRef({
    bursts: [], mars: [], flashes: [], ripples: [], confetti: [],
    bgFw: [], textFw: [],
    nextBg: Infinity, bgLimit: 3, dense: false,
    ready: false,
    spawnText: null, spawnCount: null, spawnMidnight: null, triggerEntry: null,
  });

  const now0 = new Date();
  const newYearNum = now0.getMonth()===0 && now0.getDate()===1
    ? now0.getFullYear() : now0.getFullYear() + 1;

  useEffect(() => {
    loadSounds();
    fetch('/api/apps')
      .then(r => r.json())
      .then(d => { if (Array.isArray(d)) setApps(d); })
      .catch(() => {});
  }, []);

  useEffect(() => { soundRef.current = soundOn; }, [soundOn]);

  useEffect(() => {
    const n = new Date();
    const j = n.getMonth()===0 && n.getDate()===1;
    setIsJan1(j);
    if (j) {
      setCelebrating(true);
      setEgg(true);
      setClicked(true);
      startedRef.current = true;
      try {
        const k = `ny-${n.getFullYear()}`;
        if (!localStorage.getItem(k)) {
          localStorage.setItem(k,'1');
          const s = LUCKY[Math.floor(Math.random()*LUCKY.length)];
          setBanner(s);
          setTimeout(() => setBanner(''), 9000);
        }
      } catch {}
    }
  }, []);

  useEffect(() => () => {
    previewTimers.current.forEach(t => clearTimeout(t));
    midnightTimers.current.forEach(t => clearTimeout(t));
  }, []);

  const enterMidnight = (txt) => {
    previewRef.current = false;
    setPreviewNum(null);
    previewTimers.current.forEach(t => clearTimeout(t));
    previewTimers.current = [];

    setCelebrating(true);
    setEgg(true);
    setClicked(true);
    lastSecRef.current = -1;
    const mobile = typeof window !== 'undefined' && window.innerWidth < 640;
    S.current.dense = true;
    S.current.bgLimit = mobile ? 14 : 18;

    S.current.triggerEntry?.(window.innerWidth/2, window.innerHeight*0.42, true);

    setBanner(txt || `🎊 ${newYearNum} 新年快乐！`);
    setTimeout(() => setBanner(''), 10000);

    if (soundRef.current) {
      try {
        sBoom(-0.4);
        setTimeout(() => sBoom(0.4), 100);
        setTimeout(() => sBoom(0), 200);
      } catch {}
    }

    S.current.spawnMidnight?.();
  };

  useEffect(() => {
    const getTarget = () => new Date(new Date().getFullYear()+1, 0, 1, 0, 0, 0);
    let target = getTarget();
    let lastR = -1;

    const tick = () => {
      const diff = target.getTime() - Date.now();
      if (diff <= 0) {
        if (!triggeredRef.current) {
          triggeredRef.current = true;
          enterMidnight(`🎊 ${newYearNum} 新年快乐！`);
        }
        target = getTarget();
        return;
      }
      const s = Math.floor(diff/1000);
      if (s !== lastR) {
        lastR = s;
        setCd({
          d: Math.floor(s/86400),
          h: Math.floor((s%86400)/3600),
          m: Math.floor((s%3600)/60),
          s: s%60,
        });
      }
      if (diff <= 10000 && diff > 0 && !previewRef.current) {
        const sec = Math.ceil(diff/1000);
        if (sec >= 1 && sec <= 10 && sec !== lastSecRef.current) {
          lastSecRef.current = sec;
          S.current.dense = true;
          S.current.bgLimit = Math.max(S.current.bgLimit, 6);
          S.current.spawnCount?.(String(sec));
          if (soundRef.current) sTick();
        }
      }
    };
    tick();
    const id = setInterval(tick, 200);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!egg) return;
    let c = false;
    let timer = 0;
    const tick = () => {
      if (c) return;
      if (!document.hidden && !previewRef.current && S.current.textFw.length === 0) {
        S.current.spawnText?.(BLESS[Math.floor(Math.random()*BLESS.length)]);
      }
      timer = setTimeout(tick, 2600);
    };
    timer = setTimeout(tick, 1000);
    return () => { c = true; clearTimeout(timer); };
  }, [egg]);

  const startPreview = (retry = 0) => {
    if (previewRef.current) return;
    if (!S.current.ready || !S.current.spawnCount || !S.current.triggerEntry) {
      if (retry < 5) setTimeout(() => startPreview(retry + 1), 120);
      return;
    }

    previewRef.current = true;
    previewTimers.current.forEach(t => clearTimeout(t));
    previewTimers.current = [];
    midnightTimers.current.forEach(t => clearTimeout(t));
    midnightTimers.current = [];

    audio();
    loadSounds();
    setClicked(true);
    setCelebrating(false);
    setEgg(false);
    setPreviewNum(10);
    S.current.dense = true;
    S.current.bgLimit = 6;
    S.current.triggerEntry(window.innerWidth/2, window.innerHeight*0.42, true);

    const fire = (n) => {
      setPreviewNum(n);
      S.current.dense = true;
      S.current.bgLimit = 6;
      S.current.spawnCount?.(String(n));
      if (soundRef.current) sTick();
    };

    fire(10);
    for (let i=1; i<=9; i++) {
      const num = 10 - i;
      const id = setTimeout(() => {
        if (previewRef.current) fire(num);
      }, i*1000);
      previewTimers.current.push(id);
    }
    const end = setTimeout(() => {
      if (!previewRef.current) return;
      previewRef.current = false;
      setPreviewNum(null);
      enterMidnight(`🎊 ${newYearNum} 新年快乐！`);
    }, 10000);
    previewTimers.current.push(end);
  };

  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    let W = window.innerWidth;
    let H = window.innerHeight;

    const resize = () => {
      W = window.innerWidth;
      H = window.innerHeight;
      cv.width = W * dpr;
      cv.height = H * dpr;
      cv.style.width = W + 'px';
      cv.style.height = H + 'px';
      ctx.setTransform(dpr,0,0,dpr,0,0);
      tpc.clear();
      tic.clear();
    };
    resize();
    window.addEventListener('resize', resize);

    S.current.nextBg = performance.now() + 300;
    const ease = t => 1 - Math.pow(1-t, 3);
    const isMobile = () => W < 640;

    const mkMain = (x, y) => {
      const arr = [];
      const m = PAL[Math.floor(Math.random()*PAL.length)];
      const cnt = isMobile() ? 18 : 26;
      for (let i=0; i<cnt; i++) {
        const a = Math.PI*2*i/cnt + Math.random()*0.2;
        const sp = 3 + Math.random()*1.6;
        arr.push({
          x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp-0.3,
          alpha: 1, decay: 0.011+Math.random()*0.01,
          color: Math.random()<0.35 ? PAL[Math.floor(Math.random()*PAL.length)] : m,
          size: 2+Math.random()*1.4,
          gravity: 0.035, drag: 0.988,
          trailLen: 3, trail: [],
        });
      }
      for (let i=0; i<6; i++) {
        const a = Math.PI*2*i/6 + Math.random()*0.4;
        const sp = 0.8 + Math.random()*0.6;
        arr.push({
          x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp,
          alpha: 1, decay: 0.035+Math.random()*0.015,
          color: '#FFFFFF', size: 2,
          gravity: 0.02, drag: 0.95, trailLen: 0, trail: [],
        });
      }
      return arr;
    };

    const mkBg = (x, y, kind) => {
      const m = PAL[Math.floor(Math.random()*PAL.length)];
      const s2 = PAL[Math.floor(Math.random()*PAL.length)];
      const arr = [];
      const mobile = isMobile();
      const add = (a, sp, col, sz, dec, tl, gr, dr) =>
        arr.push({ x, y, vx: Math.cos(a)*sp, vy: Math.sin(a)*sp, alpha:1, decay:dec, color:col, size:sz, gravity:gr, drag:dr, trailLen:tl, trail:[] });

      if (kind === 'peony') {
        const layers = mobile
          ? [[10,4.6,2.2,0.013,3],[8,3.2,1.8,0.014,2],[6,2.0,1.6,0.015,1]]
          : [[14,4.6,2.4,0.013,3],[12,3.2,2.0,0.014,2],[10,2.0,1.8,0.015,1]];
        layers.forEach(([n,sp,sz,dec,tl],li)=>{
          for (let i=0; i<n; i++) {
            const a = Math.PI*2*i/n + Math.random()*0.14;
            add(a, sp*(0.92+Math.random()*0.16), li===0?(Math.random()<0.75?m:s2):m, sz+Math.random()*0.8, dec+Math.random()*0.006, tl, 0.03, 0.984);
          }
        });
      } else if (kind === 'chrys') {
        const cnt = mobile ? 22 : 32;
        for (let i=0; i<cnt; i++) {
          const a = Math.PI*2*i/cnt + Math.random()*0.12;
          add(a, 2.8+Math.random()*2.2, Math.random()<0.65?m:'#fff', 1.8+Math.random()*0.9, 0.01+Math.random()*0.006, 4, 0.036, 0.986);
        }
      } else if (kind === 'willow') {
        const cnt = mobile ? 18 : 26;
        for (let i=0; i<cnt; i++) {
          const a = Math.PI*2*i/cnt + Math.random()*0.18;
          add(a, 2.2+Math.random()*1.4, Math.random()<0.85?'#FFD700':'#FFF2A6', 1.7+Math.random()*0.9, 0.008+Math.random()*0.006, 5, 0.064, 0.992);
        }
      } else if (kind === 'heart') {
        const cnt = mobile ? 22 : 30;
        for (let i=0; i<cnt; i++) {
          const t = Math.PI*2*i/cnt;
          const hx = 16*Math.pow(Math.sin(t),3);
          const hy = -(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));
          const sc = 0.24+Math.random()*0.03;
          arr.push({
            x, y, vx: hx*sc, vy: hy*sc,
            alpha: 1, decay: 0.012+Math.random()*0.005,
            color: Math.random()<0.72?'#FF3B5C':'#FF7AB8',
            size: 1.8+Math.random()*0.8,
            gravity: 0.022, drag: 0.986, trailLen: 3, trail: [],
          });
        }
      } else {
        const cnt = mobile ? 18 : 26;
        for (let i=0; i<cnt; i++) {
          const a = Math.PI*2*i/cnt;
          add(a, 4.4, i%2===0?m:s2, 1.9+Math.random()*0.6, 0.014+Math.random()*0.004, 2, 0.024, 0.988);
        }
      }

      for (let i=0; i<6; i++) {
        const a = Math.PI*2*i/6 + Math.random()*0.3;
        add(a, 0.7+Math.random()*0.5, '#fff', 2, 0.032+Math.random()*0.015, 0, 0.02, 0.95);
      }
      return arr;
    };

    const pushBg = (sx, sy, tx, ty, dur, kind) => {
      const pan = ((sx / W) - 0.5) * 1.4;
      S.current.bgFw.push({
        sx, sy, tx, ty, re: 0, rd: dur,
        color: PAL[Math.floor(Math.random()*PAL.length)],
        kind, ex: false, exAt: 0, pts: [], trail: [],
        iAt: 0, iDone: false,
        iColor: PAL[Math.floor(Math.random()*PAL.length)],
        pan,
      });
      if (soundRef.current) {
        try { sRise(pan); } catch {}
      }
    };

    const spawnBg = () => {
      if (S.current.bgFw.length >= S.current.bgLimit) return;
      const kinds = ['peony','chrys','willow','ring','heart'];
      const kind = kinds[Math.floor(Math.random()*kinds.length)];
      const sx = W*(0.12+Math.random()*0.76);
      pushBg(sx, H+10, sx+(Math.random()-0.5)*180, H*(0.14+Math.random()*0.26), 0.65+Math.random()*0.3, kind);
    };

    const flyIn = (el, lx, ly) => {
      const r = el.getBoundingClientRect();
      const dx = lx - (r.left + r.width/2);
      const dy = ly - (r.top + r.height/2);
      el.style.willChange = 'transform, opacity';
      el.style.transformOrigin = '50% 50%';
      el.style.transition = 'none';
      el.style.transform = `translate3d(${dx}px,${dy}px,0) scale(0.15)`;
      el.style.opacity = '0';
      el.style.position = 'relative';
      el.style.zIndex = '10';
      el.style.pointerEvents = 'auto';
      void el.offsetHeight;
      requestAnimationFrame(() => {
        el.style.transition = 'transform 2s cubic-bezier(0.22,1,0.36,1), opacity 1.2s ease-out';
        el.style.transform = 'translate3d(0,0,0) scale(1)';
        el.style.opacity = '1';
      });
      setTimeout(() => { el.style.willChange='auto'; el.style.zIndex=''; }, 2100);
    };

    const spawnTextBase = (text, isCd) => {
      const cx = isCd ? W*0.5 : W*(0.3+Math.random()*0.4);
      const cy = isCd ? H*0.36 : H*(0.18+Math.random()*0.14);
      const pts = textPoints(text, W, H, cx, cy, isCd);
      if (!pts.length) return;

      if (isCd) {
        [[-W*0.24, H*0.04], [W*0.24, H*0.04]].forEach(([ox,oy]) => {
          const sx = Math.max(20, Math.min(W-20, cx+ox));
          pushBg(sx, H+10, sx+(Math.random()-0.5)*80, Math.max(70, cy+oy), 0.55+Math.random()*0.15, Math.random()<0.5?'peony':'chrys');
        });
      } else {
        [[-W*0.26,-H*0.02],[W*0.26,-H*0.02],[0,-H*0.12]].forEach(([ox,oy]) => {
          const sx = Math.max(20, Math.min(W-20, cx+ox));
          pushBg(sx, H+10, sx+(Math.random()-0.5)*80, Math.max(70, cy+oy), 0.85+Math.random()*0.2, 'peony');
        });
      }

      const particles = pts.map(pt => {
        const sx = pt.x + (Math.random()-0.5)*(isCd?40:60);
        const sy = H + 20 + Math.random()*60;
        return {
          sx, sy,
          cx: sx + (pt.x-sx)*(isCd?0.5:0.55) + (Math.random()-0.5)*(isCd?40:90),
          cy: H*(isCd?0.52:0.42) + (Math.random()-0.5)*60,
          tx: pt.x, ty: pt.y, el: 0,
          dur: isCd ? 0.38+Math.random()*0.16 : 1.3+Math.random()*0.35,
          delay: Math.random()*(isCd?0.06:0.35),
          color: isCd
            ? (Math.random()<0.65?'#FFF':'#FFD700')
            : (Math.random()<0.55?'#FFE8A3':PAL[Math.floor(Math.random()*PAL.length)]),
          size: isCd ? 1.9+Math.random()*0.9 : 1.5+Math.random()*0.9,
          trail: [],
          trailLen: isCd ? 4 : 5+Math.floor(Math.random()*4),
        };
      });

      const sparks = [];
      if (!isCd) {
        const sparkCnt = isMobile() ? 70 : 130;
        for (let i=0; i<sparkCnt; i++) {
          const p = pts[Math.floor(Math.random()*pts.length)];
          sparks.push({
            bx: p.x, by: p.y, ph: Math.random()*Math.PI*2,
            color: Math.random()<0.55?'#FFE8A3':PAL[Math.floor(Math.random()*PAL.length)],
            size: 1.1+Math.random()*1.1,
            speed: 0.45+Math.random()*0.35,
          });
        }
      }

      S.current.textFw.length = 0;
      S.current.textFw.push({
        particles, dusts: [], fades: [], sparks,
        fadeInit: false, lastAmb: 0,
        bornAt: performance.now(),
        text, cx, cy, isCd,
      });

      S.current.flashes.push({
        x: cx, y: H*(isCd?0.45:0.55),
        color: '#FFFFFF', bornAt: performance.now(),
        life: isCd?0.45:0.9, size: isCd?90:130,
      });

      S.current.nextBg = performance.now() + (isCd?220:800);
      if (isCd) {
        S.current.dense = true;
        S.current.bgLimit = Math.max(S.current.bgLimit, 6);
      }
    };

    const triggerEntry = (cx, cy, force) => {
      if (!force && startedRef.current) return;
      startedRef.current = true;

      S.current.flashes.push({ x:cx, y:cy, color:'#FFF', bornAt:performance.now(), life:0.55, size:90 });
      S.current.bursts.push(...mkMain(cx, cy));

      if (force) {
        S.current.dense = true;
        S.current.bgLimit = Math.max(S.current.bgLimit, 6);
        for (let k=0; k<3; k++) {
          const sx = W*(0.25+k*0.25+(Math.random()-0.5)*0.08);
          pushBg(sx, H+10, sx+(Math.random()-0.5)*100, H*(0.2+Math.random()*0.12), 0.55+Math.random()*0.15, k===1?'heart':(k===0?'peony':'chrys'));
        }
      }

      const els = Array.from(contentRef.current?.querySelectorAll('[data-fw]') || []);
      const n = Math.max(1, els.length);
      els.forEach((el, i) => {
        const angle = Math.PI*2*i/n + (Math.random()-0.5)*0.12;
        const dist = 100 + Math.random()*90;
        const lx = Math.max(30, Math.min(W-30, cx+Math.cos(angle)*dist));
        const ly = Math.max(40, Math.min(H-40, cy+Math.sin(angle)*dist));
        S.current.mars.push({
          sx: cx+(Math.random()-0.5)*10,
          sy: cy+(Math.random()-0.5)*10,
          cx: (cx+lx)/2+(Math.random()-0.5)*24,
          cy: (cy+ly)/2-16-Math.random()*20,
          tx: lx, ty: ly, el: 0, dur: 1.1+Math.random()*0.3, delay: i*0.04,
          color: PAL[Math.floor(Math.random()*PAL.length)],
          size: 5, trail: [], targetEl: el, isMain: true, idx: i,
        });
      });

      S.current.nextBg = performance.now() + 120;
    };

    const spawnMidnight = () => {
      const mobile = isMobile();
      S.current.dense = true;
      S.current.bgLimit = mobile ? 14 : 18;
      const now = performance.now();
      S.current.nextBg = now + 20;
      const cx = W/2, cy = H*0.36;

      for (let k = 0; k < 3; k++) {
        const ex = W * (0.28 + k * 0.22) + (Math.random() - 0.5) * 60;
        const ey = H * (0.22 + Math.random() * 0.14);
        const kind = k === 1 ? 'heart' : (k === 0 ? 'peony' : 'chrys');
        S.current.bursts.push(...mkBg(ex, ey, kind));
        S.current.flashes.push({ x: ex, y: ey, color: '#FFF7D6', bornAt: now, life: 0.6, size: 140 });
      }
      S.current.flashes.push({ x: cx, y: cy, color: '#FFF7D6', bornAt: now, life: 1.0, size: 320 });

      S.current.ripples.push({ x:cx, y:cy, color:'#FFE8A3', bornAt:now, life:1.8, maxR:Math.max(W,H)*0.55 });
      setTimeout(() => S.current.ripples.push({
        x:cx, y:cy, color:'#FFB7C5', bornAt:performance.now(), life:1.6, maxR:Math.max(W,H)*0.45
      }), 180);

      const cfCount = mobile ? 100 : 200;
      for (let i=0; i<cfCount; i++) {
        S.current.confetti.push({
          x: Math.random()*W,
          y: -20-Math.random()*H*0.3,
          vx: (Math.random()-0.5)*30,
          vy: 40+Math.random()*90,
          size: 2+Math.random()*4,
          rot: Math.random()*Math.PI*2,
          vr: (Math.random()-0.5)*6,
          color: Math.random()<0.5?PAL[Math.floor(Math.random()*PAL.length)]:'#FFE8A3',
          life: 5+Math.random()*4,
          bornAt: now,
          sway: Math.random()*Math.PI*2,
        });
      }

      midnightTimers.current.forEach(t => clearTimeout(t));
      const timers = [];

      const salvo = [
        [0.2,'willow',0],   [0.5,'peony',60],   [0.8,'willow',120],
        [0.35,'chrys',180], [0.65,'heart',260], [0.5,'ring',340],
        [0.15,'peony',420], [0.85,'chrys',480], [0.3,'heart',560],
        [0.7,'willow',640], [0.5,'chrys',720],  [0.25,'ring',800],
      ];
      salvo.forEach(([px, kind, dl]) => {
        timers.push(setTimeout(() => {
          const sx = W*px;
          pushBg(sx, H+10, sx+(Math.random()-0.5)*160, H*(0.16+Math.random()*0.2), 0.65+Math.random()*0.22, kind);
        }, dl));
      });

      spawnTextBase('新年快乐', false);

      const bgCount = mobile ? 24 : 36;
      for (let i=0; i<bgCount; i++) {
        timers.push(setTimeout(() => {
          if (S.current.bgFw.length < S.current.bgLimit) spawnBg();
        }, 500+i*420));
      }

      timers.push(setTimeout(() => {
        S.current.dense = false;
        S.current.bgLimit = mobile ? 6 : 8;
        S.current.nextBg = performance.now() + 300;
      }, 20000));

      midnightTimers.current = timers;
    };

    S.current.spawnText = t => spawnTextBase(t, false);
    S.current.spawnCount = n => spawnTextBase(n, true);
    S.current.spawnMidnight = spawnMidnight;
    S.current.triggerEntry = triggerEntry;
    S.current.ready = true;

    const onDown = (e) => {
      audio();
      const r = cv.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;

      if (!startedRef.current) {
        setClicked(true);
        triggerEntry(x, y);
        return;
      }
      if (previewRef.current) {
        S.current.bursts.push(...mkMain(x, y));
        S.current.flashes.push({ x, y, color:'#FFF', bornAt:performance.now(), life:0.4, size:70 });
      }
    };
    window.addEventListener('pointerdown', onDown);

    let raf = 0;
    let stop = false;
    let last = performance.now();

    const loop = (now) => {
      if (stop) return;
      if (document.hidden) {
        last = now;
        raf = requestAnimationFrame(loop);
        return;
      }
      const dt = Math.min(0.05, (now-last)/1000);
      last = now;

      ctx.clearRect(0,0,W,H);
      ctx.globalCompositeOperation = 'lighter';

      if (now >= S.current.nextBg) {
        spawnBg();
        S.current.nextBg =
          now + (S.current.dense?240:680) + Math.random()*(S.current.dense?220:480);
      }

      for (let i=S.current.ripples.length-1; i>=0; i--) {
        const r = S.current.ripples[i];
        const age = (now-r.bornAt)/1000;
        if (age > r.life) { S.current.ripples.splice(i,1); continue; }
        const t = age/r.life;
        ctx.globalAlpha = (1-t)*0.7;
        ctx.strokeStyle = r.color;
        ctx.lineWidth = 3*(1-t)+0.6;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.maxR*ease(t), 0, Math.PI*2);
        ctx.stroke();
      }

      for (let i=S.current.bgFw.length-1; i>=0; i--) {
        const fw = S.current.bgFw[i];

        if (!fw.ex) {
          fw.re += dt;
          const t = Math.min(1, fw.re/fw.rd);
          const e = ease(t);
          const x = fw.sx + (fw.tx-fw.sx)*e;
          const y = fw.sy + (fw.ty-fw.sy)*e;

          fw.trail.push({x,y});
          if (fw.trail.length > 5) fw.trail.shift();

          ctx.globalAlpha = 0.95;
          ctx.strokeStyle = fw.color;
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          if (fw.trail.length > 1) {
            ctx.beginPath();
            ctx.moveTo(fw.trail[0].x, fw.trail[0].y);
            for (let j=1; j<fw.trail.length; j++) ctx.lineTo(fw.trail[j].x, fw.trail[j].y);
            ctx.stroke();
          }

          ctx.globalAlpha = 1;
          ctx.fillStyle = '#FFF8DC';
          ctx.beginPath();
          ctx.arc(x, y, 2.6, 0, Math.PI*2);
          ctx.fill();

          if (t >= 1) {
            fw.ex = true;
            fw.exAt = now;
            fw.iAt = now+300;
            fw.pts = mkBg(fw.tx, fw.ty, fw.kind);
            S.current.flashes.push({
              x:fw.tx, y:fw.ty, color:fw.color, bornAt:now, life:0.4, size:70
            });
            if (soundRef.current) sBoom(fw.pan);
          }
        } else {
          const age = (now-fw.exAt)/1000;
          if (age > 1.6) { S.current.bgFw.splice(i,1); continue; }

          if (!fw.iDone && now >= fw.iAt) {
            fw.iDone = true;
            const innerCnt = isMobile() ? 6 : 10;
            for (let k=0; k<innerCnt; k++) {
              const a = Math.PI*2*k/innerCnt + Math.random()*0.2;
              const sp = 1.4+Math.random()*1.2;
              fw.pts.push({
                x:fw.tx, y:fw.ty,
                vx:Math.cos(a)*sp, vy:Math.sin(a)*sp,
                alpha:1, decay:0.022+Math.random()*0.01,
                color:fw.iColor, size:1.8+Math.random()*0.7,
                gravity:0.025, drag:0.97, trailLen:2, trail:[],
              });
            }
          }

          for (const p of fw.pts) {
            if (p.alpha <= 0) continue;
            p.vy += p.gravity;
            p.vx *= p.drag;
            p.vy *= p.drag;
            p.x += p.vx;
            p.y += p.vy;
            p.alpha -= p.decay;
            if (p.alpha <= 0) continue;

            if (p.trailLen > 0) {
              p.trail.push({x:p.x, y:p.y});
              if (p.trail.length > p.trailLen) p.trail.shift();
            }

            ctx.globalAlpha = Math.max(0, p.alpha);
            ctx.fillStyle = p.color;

            if (p.trailLen > 0 && p.trail.length > 1) {
              ctx.strokeStyle = p.color;
              ctx.lineWidth = p.size*0.75;
              ctx.beginPath();
              ctx.moveTo(p.trail[0].x, p.trail[0].y);
              for (let j=1; j<p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
              ctx.stroke();
            }

            ctx.fillRect(p.x-p.size, p.y-p.size, p.size*2, p.size*2);
          }
        }
      }

      for (let i=S.current.textFw.length-1; i>=0; i--) {
        const tf = S.current.textFw[i];
        const age = (now-tf.bornAt)/1000;
        const isCd = tf.isCd;
        const flyEnd = isCd ? 0.42 : 1.5;
        const crossEnd = isCd ? 0.60 : 2.0;
        const stableEnd = isCd ? 0.88 : 4.8;
        const fadeEnd = isCd ? 1.12 : 6.5;

        if (age > fadeEnd) { S.current.textFw.splice(i,1); continue; }

        const crossT = age < flyEnd ? 0 : age < crossEnd ? (age-flyEnd)/(crossEnd-flyEnd) : 1;
        const fadeOutT = age > stableEnd ? Math.max(0, 1-(age-stableEnd)/(fadeEnd-stableEnd)) : 1;
        const pA = 1-crossT;

        if (pA > 0.01) {
          for (const p of tf.particles) {
            if (p.delay > 0) { p.delay -= dt; continue; }
            p.el += dt;
            const t = Math.min(1, p.el/p.dur);
            const e = ease(t);
            const x = (1-e)*(1-e)*p.sx + 2*(1-e)*e*p.cx + e*e*p.tx;
            const y = (1-e)*(1-e)*p.sy + 2*(1-e)*e*p.cy + e*e*p.ty;

            p.trail.push({x,y});
            if (p.trail.length > p.trailLen) p.trail.shift();

            ctx.globalAlpha = pA*0.95;
            ctx.strokeStyle = p.color;
            ctx.fillStyle = p.color;
            ctx.lineCap = 'round';
            ctx.lineWidth = p.size*0.75;

            if (p.trail.length > 1) {
              ctx.beginPath();
              ctx.moveTo(p.trail[0].x, p.trail[0].y);
              for (let j=1; j<p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
              ctx.stroke();
            }

            ctx.fillRect(x-p.size, y-p.size, p.size*2, p.size*2);
          }
        }

        if (age > flyEnd) {
          const imgs = textImages(tf.text, W, H, tf.cx, tf.cy, isCd);
          if (imgs) {
            const cross = age < crossEnd ? Math.pow((age-flyEnd)/(crossEnd-flyEnd), 1.6) : 1;
            const breath = isCd ? 0.95 : 0.42+0.12*Math.sin((now-tf.bornAt)/680);
            const vis = Math.min(cross, fadeOutT);

            ctx.globalAlpha = breath*vis;
            ctx.drawImage(imgs.glow, 0, 0);

            ctx.globalAlpha = (isCd?0.9:0.45)*vis;
            ctx.drawImage(imgs.sharp, 0, 0);
          }
        }

        if (!isCd) {
          if (age > crossEnd) {
            const vis = Math.min(crossT, fadeOutT);
            for (const s of tf.sparks) {
              const wx = Math.sin((now/620)*s.speed+s.ph)*6;
              const wy = Math.cos((now/740)*s.speed+s.ph)*4;
              const x = s.bx+wx;
              const y = s.by+wy;

              ctx.globalAlpha = vis*0.55;
              ctx.strokeStyle = s.color;
              ctx.lineWidth = s.size*0.7;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(x-wx*0.55, y-wy*0.55);
              ctx.lineTo(x, y);
              ctx.stroke();

              ctx.fillStyle = s.color;
              ctx.fillRect(x-s.size, y-s.size, s.size*2, s.size*2);
            }
          }

          if (age > crossEnd && age < stableEnd && now - tf.lastAmb > 320) {
            tf.lastAmb = now;
            for (let k=0; k<2; k++) {
              const p = tf.particles[Math.floor(Math.random()*tf.particles.length)];
              tf.dusts.push({
                x: p.tx+(Math.random()-0.5)*8,
                y: p.ty+(Math.random()-0.5)*8,
                vx: (Math.random()-0.5)*12,
                vy: -10-Math.random()*16,
                size: 1.2+Math.random()*1.2,
                bornAt: now,
                life: 1.6+Math.random()*1.4,
                color: Math.random()<0.7?'#FFE8A3':PAL[Math.floor(Math.random()*PAL.length)],
                ph: Math.random()*Math.PI*2,
              });
            }
          }

          for (let k=tf.dusts.length-1; k>=0; k--) {
            const sd = tf.dusts[k];
            const sa = (now-sd.bornAt)/1000;
            if (sa > sd.life) { tf.dusts.splice(k,1); continue; }
            const t = sa/sd.life;
            const sway = Math.sin(sd.ph+sa*2)*5;
            const x = sd.x + sd.vx*sa + sway;
            const y = sd.y + sd.vy*sa + sa*sa*2.4;

            ctx.globalAlpha = Math.sin(t*Math.PI)*0.65;
            ctx.strokeStyle = sd.color;
            ctx.lineWidth = sd.size*0.7;
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x-sd.vx*0.06, y-sd.vy*0.06);
            ctx.stroke();

            ctx.fillStyle = sd.color;
            ctx.fillRect(x-sd.size, y-sd.size, sd.size*2, sd.size*2);
          }

          if (age > stableEnd) {
            if (!tf.fadeInit) {
              tf.fadeInit = true;
              const cnt = Math.min(isMobile() ? 100 : 180, tf.particles.length);
              for (let k=0; k<cnt; k++) {
                const p = tf.particles[Math.floor(Math.random()*tf.particles.length)];
                tf.fades.push({
                  x: p.tx, y: p.ty,
                  vx: (Math.random()-0.5)*26,
                  vy: -6-Math.random()*20,
                  size: 1.2+Math.random()*1.2,
                  color: Math.random()<0.7?'#FFE8A3':PAL[Math.floor(Math.random()*PAL.length)],
                  trail: [],
                });
              }
            }

            const fadeT = (age-stableEnd)/(fadeEnd-stableEnd);
            const drag = Math.pow(0.958, dt*60);

            for (const fp of tf.fades) {
              fp.vx *= drag;
              fp.vy = fp.vy*drag + 14*dt;
              fp.x += fp.vx*dt*2.1;
              fp.y += fp.vy*dt*2.1;
              fp.trail.push({x:fp.x, y:fp.y});
              if (fp.trail.length > 4) fp.trail.shift();

              ctx.globalAlpha = Math.max(0, (1-fadeT)*0.85);
              ctx.strokeStyle = fp.color;
              ctx.fillStyle = fp.color;
              ctx.lineWidth = fp.size*0.75;
              ctx.lineCap = 'round';

              if (fp.trail.length > 1) {
                ctx.beginPath();
                ctx.moveTo(fp.trail[0].x, fp.trail[0].y);
                for (let j=1; j<fp.trail.length; j++) ctx.lineTo(fp.trail[j].x, fp.trail[j].y);
                ctx.stroke();
              }

              ctx.fillRect(fp.x-fp.size, fp.y-fp.size, fp.size*2, fp.size*2);
            }
          }
        }
      }

      for (let i=S.current.bursts.length-1; i>=0; i--) {
        const p = S.current.bursts[i];
        p.vy += p.gravity;
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= p.decay;

        if (p.alpha <= 0 || p.y > H+40) { S.current.bursts.splice(i,1); continue; }

        if (p.trailLen > 0) {
          p.trail.push({x:p.x, y:p.y});
          if (p.trail.length > p.trailLen) p.trail.shift();
        }

        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.fillStyle = p.color;

        if (p.trailLen > 0 && p.trail.length > 1) {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size*0.75;
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let j=1; j<p.trail.length; j++) ctx.lineTo(p.trail[j].x, p.trail[j].y);
          ctx.stroke();
        }

        ctx.fillRect(p.x-p.size, p.y-p.size, p.size*2, p.size*2);
      }

      for (let i=S.current.mars.length-1; i>=0; i--) {
        const m = S.current.mars[i];
        if (m.delay > 0) { m.delay -= dt; continue; }
        m.el += dt;
        const t = Math.min(1, m.el/m.dur);
        const e = ease(t);
        const x = (1-e)*(1-e)*m.sx + 2*(1-e)*e*m.cx + e*e*m.tx;
        const y = (1-e)*(1-e)*m.sy + 2*(1-e)*e*m.cy + e*e*m.ty;

        m.trail.push({x,y});
        if (m.trail.length > 10) m.trail.shift();

        ctx.globalAlpha = 1;
        ctx.strokeStyle = m.color;
        ctx.fillStyle = m.color;
        ctx.lineWidth = m.size;
        ctx.lineCap = 'round';

        if (m.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(m.trail[0].x, m.trail[0].y);
          for (let j=1; j<m.trail.length; j++) ctx.lineTo(m.trail[j].x, m.trail[j].y);
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(x, y, m.size, 0, Math.PI*2);
        ctx.fill();

        if (t >= 1) {
          S.current.flashes.push({
            x: m.tx, y: m.ty, color: m.color, bornAt: now,
            life: m.isMain?0.9:0.6, size: m.isMain?30:20,
          });
          if (m.isMain && m.targetEl) flyIn(m.targetEl, m.tx, m.ty);
          S.current.mars.splice(i,1);
        }
      }

      for (let i=S.current.flashes.length-1; i>=0; i--) {
        const f = S.current.flashes[i];
        const age = (now-f.bornAt)/1000;
        if (age > f.life) { S.current.flashes.splice(i,1); continue; }
        const p = age/f.life;
        const r = f.size*(0.2+p*0.9);
        const alpha = 1-p;

        ctx.globalAlpha = alpha*0.28;
        ctx.fillStyle = f.color;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r, 0, Math.PI*2);
        ctx.fill();

        ctx.globalAlpha = alpha*0.8;
        ctx.beginPath();
        ctx.arc(f.x, f.y, r*0.35, 0, Math.PI*2);
        ctx.fill();
      }

      for (let i=S.current.confetti.length-1; i>=0; i--) {
        const cf = S.current.confetti[i];
        const age = (now-cf.bornAt)/1000;
        if (age > cf.life) { S.current.confetti.splice(i,1); continue; }

        cf.vy += 18*dt;
        cf.x += (cf.vx + Math.sin(cf.sway+age*3)*18)*dt;
        cf.y += cf.vy*dt;
        cf.rot += cf.vr*dt;

        const alpha = age > cf.life-1.5 ? Math.max(0,(cf.life-age)/1.5) : 1;
        ctx.globalAlpha = alpha;
        ctx.save();
        ctx.translate(cf.x, cf.y);
        ctx.rotate(cf.rot);
        ctx.fillStyle = cf.color;
        ctx.fillRect(-cf.size/2, -cf.size, cf.size, cf.size*2);
        ctx.restore();
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);

    return () => {
      stop = true;
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointerdown', onDown);
      S.current.ready = false;
      S.current.spawnText = null;
      S.current.spawnCount = null;
      S.current.spawnMidnight = null;
      S.current.triggerEntry = null;
    };
  }, []);

  const latest = apps[0];
  const pad = n => String(n).padStart(2,'0');

  return (
    <>
      <style>{`
        .ny-root{position:relative;min-height:100vh;min-height:100dvh;overflow-x:hidden;background:radial-gradient(circle at 20% 10%,rgba(55,95,220,.38),transparent 45%),radial-gradient(circle at 80% 20%,rgba(170,80,255,.32),transparent 45%),linear-gradient(180deg,#050716 0%,#0a1030 45%,#150b2e 100%);touch-action:manipulation;color:#fff}
        .ny-root .glass{background:linear-gradient(135deg, rgba(255,255,255,.08), rgba(255,255,255,.02)) !important;backdrop-filter:blur(8px) saturate(150%) !important;-webkit-backdrop-filter:blur(8px) saturate(150%) !important;border:1px solid rgba(255,255,255,.16) !important;box-shadow:inset 0 1px 0 rgba(255,255,255,.16), 0 4px 16px rgba(0,0,0,.12) !important}
        .ny-canvas{position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:2}
        .ny-stars{position:fixed;inset:0;z-index:1;pointer-events:none;background-image:radial-gradient(1.5px 1.5px at 12% 18%,rgba(255,255,255,.85) 50%,transparent 51%),radial-gradient(1.2px 1.2px at 28% 42%,rgba(255,240,200,.75) 50%,transparent 51%),radial-gradient(1.6px 1.6px at 46% 14%,rgba(190,220,255,.8) 50%,transparent 51%),radial-gradient(1.2px 1.2px at 64% 32%,rgba(255,255,255,.7) 50%,transparent 51%),radial-gradient(1.4px 1.4px at 78% 20%,rgba(255,215,150,.75) 50%,transparent 51%);opacity:.8}
        .ny-aurora{position:fixed;border-radius:50%;filter:blur(95px);opacity:.42;pointer-events:none;z-index:0;animation:nyA 16s ease-in-out infinite alternate}
        .ny-aurora-1{width:46vw;height:46vw;left:-12vw;top:-10vw;background:radial-gradient(circle,rgba(90,130,255,.75),rgba(150,100,255,.18) 55%,transparent 72%)}
        .ny-aurora-2{width:42vw;height:42vw;right:-10vw;top:14vh;background:radial-gradient(circle,rgba(255,90,140,.55),rgba(124,196,255,.16) 55%,transparent 72%);animation-delay:-5s}
        @keyframes nyA{0%{transform:translate3d(0,0,0) scale(1)}50%{transform:translate3d(4vw,-3vh,0) scale(1.12)}100%{transform:translate3d(-3vw,4vh,0) scale(.96)}}
        .ny-content{position:relative;z-index:5;max-width:1000px;margin:0 auto;padding:26px 20px 90px}
        [data-fw]{opacity:0;pointer-events:none}
        .ny-hint{position:fixed;inset:0;z-index:4;display:flex;align-items:center;justify-content:center;flex-direction:column;gap:14px;pointer-events:none;transition:opacity .5s ease}
        .ny-title{font-size:clamp(2rem,6.4vw,4rem);line-height:1.15;margin-top:18px;background:linear-gradient(100deg,#FFE8A3,#FFB7C5,#7CC4FF,#FFD700);background-size:300% 100%;-webkit-background-clip:text;background-clip:text;color:transparent;animation:nyT 6s linear infinite}
        @keyframes nyT{0%{background-position:0% 50%}100%{background-position:300% 50%}}
        .ny-card{position:relative;padding:30px;border-radius:28px;background:linear-gradient(145deg, rgba(255,255,255,.10), rgba(255,255,255,.03));border:1px solid rgba(255,225,150,.28);box-shadow:0 12px 50px rgba(0,0,0,.35), inset 0 1px 1px rgba(255,255,255,.4);backdrop-filter:blur(10px) saturate(140%);-webkit-backdrop-filter:blur(10px) saturate(140%);overflow:hidden}
        .ny-gold-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;padding:14px 32px;border-radius:999px;border:1px solid rgba(255,230,160,.7);background:linear-gradient(120deg,#FFD86B,#FF8A8A,#FFB7C5,#FFD86B);background-size:260% 100%;color:#241634;font-weight:800;box-shadow:0 8px 28px rgba(255,170,90,.38),inset 0 1px 1px rgba(255,255,255,.8);animation:nyB 3.5s linear infinite}
        @keyframes nyB{0%{background-position:0% 50%}100%{background-position:260% 50%}}
        .ny-banner{position:fixed;top:calc(24px + env(safe-area-inset-top, 0px));left:50%;transform:translateX(-50%);z-index:999;padding:10px 20px;border-radius:999px;background:rgba(20,14,45,.88);border:1px solid rgba(255,220,140,.5);color:#FFE8A3;font-weight:700;font-size:.95rem;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);box-shadow:0 8px 30px rgba(255,200,90,.25);max-width:calc(100vw - 32px);text-align:center}
        .ny-prev{position:fixed;right:16px;bottom:calc(16px + env(safe-area-inset-bottom, 0px));z-index:1000;padding:10px 16px;border-radius:999px;background:rgba(20,14,45,.72);border:1px solid rgba(255,220,140,.45);color:#FFE8A3;font-size:.85rem;cursor:pointer;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);transition:transform .15s ease}
        .ny-prev:active{transform:scale(.96)}
        .ny-snd{position:fixed;right:16px;bottom:calc(64px + env(safe-area-inset-bottom, 0px));z-index:1000;padding:8px 12px;border-radius:999px;background:rgba(20,14,45,.72);border:1px solid rgba(255,220,140,.4);color:#FFE8A3;font-size:.78rem;cursor:pointer;backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px)}
        .ny-snd:active{transform:scale(.96)}
        @media(max-width:640px){
          .ny-content{padding:18px 14px 140px}
          .ny-card{padding:20px;border-radius:22px}
          .ny-title{font-size:clamp(1.6rem,7vw,2.4rem)}
          .ny-prev{font-size:.8rem;padding:9px 14px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom, 0px))}
          .ny-snd{font-size:.72rem;padding:7px 10px;right:12px;bottom:calc(56px + env(safe-area-inset-bottom, 0px))}
        }
      `}</style>

      <div className="ny-root">
        <div className="ny-aurora ny-aurora-1" />
        <div className="ny-aurora ny-aurora-2" />
        <div className="ny-stars" />
        <canvas ref={canvasRef} className="ny-canvas" aria-hidden="true" />
        {banner && <div className="ny-banner">{banner}</div>}

        <div className="ny-hint" style={{ opacity: clicked ? 0 : 1 }}>
          <div style={{ fontSize:'1.4rem',color:'#FFE8A3',fontWeight:800,textAlign:'center',padding:'0 20px' }}>
            🎆 点击屏幕任意位置
          </div>
          <div style={{ opacity:.82,color:'#DCE5FF',textAlign:'center',padding:'0 20px' }}>
            烟花在点击处炸开，最后 10 秒一起倒数跨年
          </div>
        </div>

        <div ref={contentRef} className="ny-content">
          <div data-fw style={{ display:'flex',justifyContent:'space-between',alignItems:'center',gap:12,flexWrap:'wrap' }}>
            <div style={{ fontWeight:800,letterSpacing:1,color:'#EAF2FF' }}>
              {isJan1 ? `🎊 Glass Hub · ${newYearNum} 元旦快乐` : '✨ Glass Hub · 跨年夜'}
            </div>
            <div style={{ display:'flex',gap:10 }}>
              <Link href="/" className="glass" style={{ padding:'8px 16px',borderRadius:999,color:'#E8ECFF' }}>🏠 首页</Link>
              <Link href="/admin" className="glass" style={{ padding:'8px 16px',borderRadius:999,color:'#E8ECFF' }}>🛠️ 后台</Link>
            </div>
          </div>

          <div data-fw style={{ textAlign:'center',padding:'40px 0 20px' }}>
            <div className="glass" style={{ display:'inline-block',padding:'8px 18px',borderRadius:999,color:'#FFE8A3' }}>
              {isJan1 ? `🎊 ${newYearNum} 元旦快乐 · 新年新起点` : `🎆 距离 ${newYearNum} 元旦`}
            </div>
            <h1 className="ny-title">
              {celebrating ? `🎊 ${newYearNum} 新年快乐 · Happy New Year` : '软件下载 · 跨年夜'}
            </h1>
            <p style={{ opacity:.84,color:'#D9E3FF',marginTop:10 }}>
              {isJan1 ? '新的一年，新的资源，新的开始' : '23:59:50 开始 10 秒倒数，零点烟花齐射'}
            </p>
          </div>

          <div data-fw style={{ display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(64px,1fr))',gap:10,maxWidth:560,margin:'0 auto' }}>
            {([['DAYS 天',cd.d],['HOURS 时',cd.h],['MINS 分',cd.m],['SECS 秒',cd.s]]).map(([l,v]) => (
              <div key={l} className="glass" style={{ padding:'14px 6px',borderRadius:18 }}>
                <div style={{ fontSize:'1.7rem',fontWeight:800,color:'#FFE8A3',fontVariantNumeric:'tabular-nums' }}>
                  {pad(v)}
                </div>
                <div style={{ fontSize:'.7rem',opacity:.7,marginTop:4,letterSpacing:1 }}>{l}</div>
              </div>
            ))}
          </div>

          <div data-fw className="ny-card" style={{ marginTop:24,textAlign:'center' }}>
            {latest ? (
              <>
                <div style={{ display:'flex',justifyContent:'center',alignItems:'center',gap:12,flexWrap:'wrap' }}>
                  <h2 style={{ fontSize:'1.5rem',margin:0,color:'#F3F6FF' }}>📱 {latest.name}</h2>
                  <span className="glass" style={{ padding:'4px 12px',borderRadius:999,color:'#7CC4FF',fontSize:'.84rem' }}>
                    {latest.version}
                  </span>
                </div>
                <p style={{ marginTop:12,color:'#DCE5FF',opacity:.86 }}>
                  {latest.description || 'Glass Hub 安卓客户端'}
                </p>
                <div style={{ marginTop:22,display:'inline-flex',gap:12,flexWrap:'wrap',justifyContent:'center' }}>
                  <a href={latest.download_url} className="ny-gold-btn">⬇️ 立即下载 APK</a>
                </div>
                {latest.changelog && (
                  <div style={{ marginTop:20,padding:16,borderRadius:16,background:'rgba(255,255,255,.06)',border:'1px solid rgba(255,255,255,.12)',whiteSpace:'pre-wrap',color:'#E6ECFF',textAlign:'left' }}>
                    <strong style={{ color:'#FFE8A3' }}>🎉 更新日志</strong>{'\n'}{latest.changelog}
                  </div>
                )}
              </>
            ) : (
              <>
                <h2 style={{ color:'#F3F6FF' }}>📱 客户端即将发布</h2>
                <p style={{ marginTop:10,color:'#DCE5FF',opacity:.85 }}>
                  后台发布版本后这里会出现下载按钮
                </p>
              </>
            )}
          </div>
        </div>

        <button
          className="ny-prev"
          onClick={() => startPreview()}
          style={previewNum!==null ? { cursor:'wait', opacity:.85 } : undefined}
        >
          {previewNum!==null ? `⏳ 倒计时 ${previewNum}...` : '🎊 预览 10 秒跨年 + 彩蛋烟花'}
        </button>

        <button
          className="ny-snd"
          onClick={() => {
            const n = !soundOn;
            setSoundOn(n);
            if (n) {
              audio();
              loadSounds();
              sTick();
            }
          }}
        >
          {soundOn ? '🔊 音效开' : '🔇 音效关'}
        </button>
      </div>
    </>
  );
}
