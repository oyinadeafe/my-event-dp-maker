/* Event DP Maker — generator. Everything runs client-side. */
(function () {
  "use strict";
  var MAXDIM = 2000;                 // cap processing size (DPs are for social)
  var SWATCHES = ["#D6208A","#E23744","#F26B21","#E0A42B","#1FA363","#0E9AA7","#2D6CDF","#6C3EC2","#111827","#0F172A"];

  var $ = function (id) { return document.getElementById(id); };
  var fileInput = $("file"), drop = $("drop");
  var cv = $("cv"), cvctx = cv.getContext("2d");
  var frameCanvas = document.createElement("canvas"), fctx = frameCanvas.getContext("2d");
  var srcCanvas = document.createElement("canvas"), sctx = srcCanvas.getContext("2d", { willReadFrequently: true });

  var W = 0, H = 0, baseData = null, hasAlpha = false;
  var keyColor = [0, 255, 0], tol = 55, windowRect = null;
  var accent = "#D6208A";

  /* ---------- theme ---------- */
  function inkFor(hex){var c=hex.replace("#","");var r=parseInt(c.substr(0,2),16),g=parseInt(c.substr(2,2),16),b=parseInt(c.substr(4,2),16);return (0.299*r+0.587*g+0.114*b)>150?"#1b1623":"#ffffff";}
  function setAccent(hex){
    accent = hex;
    document.documentElement.style.setProperty("--accent", hex);
    document.documentElement.style.setProperty("--accent-ink", inkFor(hex));
    $("customCol").value = hex;
    Array.prototype.forEach.call(document.querySelectorAll(".sw"), function (s) {
      s.classList.toggle("active", s.getAttribute("data-c").toLowerCase() === hex.toLowerCase());
    });
  }
  (function buildSwatches(){
    var box = $("swatches");
    SWATCHES.forEach(function (c) {
      var b = document.createElement("button");
      b.className = "sw"; b.style.background = c; b.setAttribute("data-c", c); b.setAttribute("aria-label", c);
      b.addEventListener("click", function () { setAccent(c); });
      box.appendChild(b);
    });
  })();
  $("customCol").addEventListener("input", function (e) { setAccent(e.target.value); });

  /* ---------- toast ---------- */
  var tT; function toast(m){var el=$("toast");el.textContent=m;el.classList.add("show");clearTimeout(tT);tT=setTimeout(function(){el.classList.remove("show");},2000);}

  /* ---------- upload ---------- */
  drop.addEventListener("dragover", function (e) { e.preventDefault(); drop.classList.add("over"); });
  drop.addEventListener("dragleave", function () { drop.classList.remove("over"); });
  drop.addEventListener("drop", function (e) {
    e.preventDefault(); drop.classList.remove("over");
    if (e.dataTransfer.files && e.dataTransfer.files[0]) loadFile(e.dataTransfer.files[0]);
  });
  fileInput.addEventListener("change", function (e) { if (e.target.files[0]) loadFile(e.target.files[0]); });

  function loadFile(file) {
    if (!/^image\//.test(file.type)) { toast("Please choose an image file"); return; }
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      var s = Math.min(1, MAXDIM / Math.max(img.width, img.height));
      W = Math.round(img.width * s); H = Math.round(img.height * s);
      srcCanvas.width = frameCanvas.width = cv.width = W;
      srcCanvas.height = frameCanvas.height = cv.height = H;
      sctx.clearRect(0, 0, W, H); sctx.drawImage(img, 0, 0, W, H);
      baseData = sctx.getImageData(0, 0, W, H);
      hasAlpha = detectAlpha(baseData);
      // initial guess: centre pixel (where the photo hole usually is)
      var cp = ((H >> 1) * W + (W >> 1)) * 4;
      keyColor = [baseData.data[cp], baseData.data[cp + 1], baseData.data[cp + 2]];
      $("eyhint").classList.toggle("hide", hasAlpha);
      $("modePill").textContent = hasAlpha ? "Transparent PNG (auto)" : "Picked colour";
      $("tol").disabled = hasAlpha; $("repick").disabled = hasAlpha;
      unlock();
      processFrame();
      $("s2").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    img.src = url;
  }
  function unlock(){ ["s2","s3","s4"].forEach(function(id){$(id).classList.remove("locked");}); }

  function detectAlpha(d){ var a=d.data, n=0; for(var i=3;i<a.length;i+=4){ if(a[i]<250){ n++; if(n>(a.length/4)*0.005) return true; } } return false; }

  /* ---------- colour key ---------- */
  function processFrame() {
    if (!baseData) return;
    var fd;
    if (hasAlpha) {
      fd = new ImageData(new Uint8ClampedArray(baseData.data), W, H);
    } else {
      var out = new Uint8ClampedArray(baseData.data);
      var kr = keyColor[0], kg = keyColor[1], kb = keyColor[2];
      var ramp = Math.max(6, tol * 0.33), lo = tol - ramp;
      for (var i = 0; i < out.length; i += 4) {
        var dr = out[i] - kr, dg = out[i + 1] - kg, db = out[i + 2] - kb;
        var d = Math.sqrt(dr * dr + dg * dg + db * db);
        if (d <= lo) out[i + 3] = 0;
        else if (d < tol) out[i + 3] = Math.round(255 * (d - lo) / ramp);
      }
      fd = new ImageData(out, W, H);
    }
    fctx.putImageData(fd, 0, 0);
    windowRect = bboxTransparent(fd);
    drawPreview();
    updateWarn();
  }

  function bboxTransparent(fd) {
    var a = fd.data, x0 = W, y0 = H, x1 = -1, y1 = -1, count = 0;
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) {
      if (a[(y * W + x) * 4 + 3] < 128) { count++; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < 0) return null;
    return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, count: count };
  }

  function drawPreview() {
    cvctx.clearRect(0, 0, W, H);
    if ($("sampleToggle").checked && windowRect) drawSample(windowRect);
    cvctx.drawImage(frameCanvas, 0, 0);
  }
  function drawSample(r) {
    var g = cvctx.createLinearGradient(r.x, r.y, r.x + r.w, r.y + r.h);
    g.addColorStop(0, "#f2b8d6"); g.addColorStop(1, "#cfe0f5");
    cvctx.fillStyle = g; cvctx.fillRect(r.x, r.y, r.w, r.h);
    // simple head-and-shoulders silhouette so overlap is visible
    cvctx.fillStyle = "rgba(120,80,120,.55)";
    var cx = r.x + r.w / 2, hr = Math.min(r.w, r.h) * 0.2, hy = r.y + r.h * 0.42;
    cvctx.beginPath(); cvctx.arc(cx, hy, hr, 0, 7); cvctx.fill();
    cvctx.beginPath(); cvctx.ellipse(cx, r.y + r.h + hr * 0.6, hr * 2.1, hr * 2.2, 0, Math.PI, 0); cvctx.fill();
    cvctx.fillStyle = "rgba(40,20,40,.5)"; cvctx.font = "600 " + Math.round(r.w * 0.06) + "px Poppins, sans-serif";
    cvctx.textAlign = "center"; cvctx.fillText("sample", cx, r.y + r.h * 0.14); cvctx.textAlign = "left";
  }

  function updateWarn() {
    var w = $("warn");
    if (!windowRect) { w.hidden = false; w.textContent = "No see-through area found yet. Click the photo-area colour on the flyer" + (hasAlpha ? "" : ", or raise the match strength") + "."; return; }
    var area = windowRect.count / (W * H);
    if (area > 0.72) { w.hidden = false; w.textContent = "A lot of the flyer went see-through — lower the match strength or click a more unique colour."; }
    else w.hidden = true;
  }

  /* ---------- eyedropper ---------- */
  cv.addEventListener("click", function (e) {
    if (!baseData || hasAlpha) return;
    var r = cv.getBoundingClientRect();
    var x = Math.min(W - 1, Math.max(0, Math.floor((e.clientX - r.left) / r.width * W)));
    var y = Math.min(H - 1, Math.max(0, Math.floor((e.clientY - r.top) / r.height * H)));
    var p = (y * W + x) * 4;
    keyColor = [baseData.data[p], baseData.data[p + 1], baseData.data[p + 2]];
    $("eyhint").classList.add("hide");
    processFrame();
  });
  $("repick").addEventListener("click", function () { $("eyhint").classList.remove("hide"); toast("Click the photo area on the flyer"); });
  $("tol").addEventListener("input", function (e) { tol = parseInt(e.target.value, 10); $("tolVal").textContent = tol; processFrame(); });
  $("tolVal").textContent = tol;
  $("sampleToggle").addEventListener("change", drawPreview);

  /* ---------- export ---------- */
  function frameDataURL() {
    var u = frameCanvas.toDataURL("image/webp", 0.92);
    if (u.indexOf("data:image/webp") !== 0) u = frameCanvas.toDataURL("image/png");
    return u;
  }
  function download(name, blob) {
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = name; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 500);
  }
  function slug(s){ return (s||"event").toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,40) || "event"; }

  $("exportPng").addEventListener("click", function () {
    if (!windowRect) { toast("Mark the photo area first"); return; }
    frameCanvas.toBlob(function (b) { download(slug($("title").value) + "-frame.png", b); toast("Frame PNG saved"); }, "image/png");
  });

  $("exportPage").addEventListener("click", function () {
    if (!windowRect) { toast("Mark the photo area first"); return; }
    var html = EVENT_TEMPLATE
      .split("{{FRAME}}").join(frameDataURL())
      .split("{{CW}}").join(String(W))
      .split("{{CH}}").join(String(H))
      .split("{{WX}}").join(String(windowRect.x))
      .split("{{WY}}").join(String(windowRect.y))
      .split("{{WW}}").join(String(windowRect.w))
      .split("{{WH}}").join(String(windowRect.h))
      .split("{{ACCENT}}").join(accent)
      .split("{{INK}}").join(inkFor(accent))
      .split("{{TITLE}}").join(escapeHtml($("title").value || "I'm attending"));
    download(slug($("title").value) + "-dp.html", new Blob([html], { type: "text/html" }));
    toast("Guest page saved — send it to attendees");
  });
  function escapeHtml(s){ return String(s).replace(/[&<>"]/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;","\"":"&quot;"}[c]; }); }

  /* ---------- shareable link (Supabase) ---------- */
  var _sb = null;
  function supa(){
    if (_sb) return _sb;
    var C = window.DPMAKER_CONFIG;
    if (!window.supabase || !C || !C.SUPABASE_URL) return null;
    _sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY);
    return _sb;
  }
  function randId(){
    try { var a = new Uint8Array(10); crypto.getRandomValues(a);
      var s = ""; for (var i = 0; i < a.length; i++) s += "0123456789abcdefghijklmnopqrstuvwxyz"[a[i] % 36];
      return s;
    } catch (e) { return Math.random().toString(36).slice(2, 12); }
  }
  function frameBlob(cb){ frameCanvas.toBlob(function (b) { cb(b, b && b.type === "image/webp" ? "webp" : "png"); }, "image/webp", 0.9); }
  function linkMsg(t, cls){ var m = $("linkmsg"); m.hidden = !t; m.textContent = t || ""; m.className = "linkmsg" + (cls ? " " + cls : ""); }

  $("createLink").addEventListener("click", function () {
    if (!windowRect) { toast("Mark the photo area first"); return; }
    var s = supa();
    if (!s) { linkMsg("Online sharing isn't set up. Use “Other ways to share” below.", "err"); return; }
    var btn = this, old = btn.textContent;
    btn.disabled = true; btn.textContent = "Uploading…"; linkMsg("", "");
    function done(){ btn.disabled = false; btn.textContent = old; }
    frameBlob(function (blob, ext) {
      var C = window.DPMAKER_CONFIG;
      if (!blob) { done(); linkMsg("Couldn't prepare the image. Try again.", "err"); return; }
      if (C.MAX_FRAME_BYTES && blob.size > C.MAX_FRAME_BYTES) { done(); linkMsg("Flyer file is too large. Use a smaller flyer and try again.", "err"); return; }
      var id = randId(), path = id + "." + ext;
      s.storage.from(C.BUCKET).upload(path, blob, { contentType: blob.type, upsert: false })
        .then(function (up) {
          if (up.error) throw up.error;
          var frameUrl = s.storage.from(C.BUCKET).getPublicUrl(path).data.publicUrl;
          return s.from("events").insert({
            id: id, title: ($("title").value || "I'm attending"), accent: accent, ink: inkFor(accent),
            cw: W, ch: H, wx: windowRect.x, wy: windowRect.y, ww: windowRect.w, wh: windowRect.h, frame_url: frameUrl
          });
        })
        .then(function (ins) {
          if (ins.error) throw ins.error;
          var url = new URL("event.html?e=" + id, location.href).href;
          $("linkUrl").value = url; $("linkbox").hidden = false;
          linkMsg("Link ready — share it with your guests.", "ok");
          done();
        })
        .catch(function (err) {
          done();
          linkMsg("Couldn't create the link: " + ((err && err.message) ? err.message : "please try again."), "err");
        });
    });
  });

  $("copyLink").addEventListener("click", function () {
    var i = $("linkUrl"); i.select();
    var v = i.value, ok = function () { toast("Link copied"); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(v).then(ok, function () { try { document.execCommand("copy"); } catch (e) {} ok(); });
    else { try { document.execCommand("copy"); } catch (e) {} ok(); }
  });

  setAccent(accent);

  /* ================= EXPORTED GUEST PAGE (self-contained) ================= */
  var EVENT_TEMPLATE = [
'<!DOCTYPE html><html lang="en"><head><meta charset="UTF-8">',
'<title>{{TITLE}}</title>',
'<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
'<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
'<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Poppins:wght@500;600;700;800&display=swap">',
'<style>',
':root{--accent:{{ACCENT}};--ink:{{INK}}}',
'*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}',
'body{margin:0;min-height:100vh;color:#fff;background:radial-gradient(130% 80% at 50% -10%,color-mix(in srgb,var(--accent) 55%,#120a16) 0%,#120a16 60%);font-family:"Poppins",system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:20px 15px 46px;line-height:1.5}',
'.wrap{max-width:440px;margin:0 auto;display:flex;flex-direction:column;gap:14px}',
'header{text-align:center}h1{font-size:24px;font-weight:800;margin:2px 0 4px}.sub{color:rgba(255,255,255,.72);font-size:13px}',
'.stage{background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:10px}',
'.box{position:relative;width:100%;aspect-ratio:{{CW}}/{{CH}};border-radius:11px;overflow:hidden;background:#241e30;touch-action:none}',
'canvas{display:block;width:100%;height:100%;cursor:grab}canvas:active{cursor:grabbing}',
'.hint{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);background:rgba(0,0,0,.6);font-size:11px;font-weight:600;padding:6px 12px;border-radius:20px;pointer-events:none;opacity:0;transition:.2s}.hint.show{opacity:1}',
'.btn{font:inherit;font-weight:700;font-size:15px;cursor:pointer;border:0;border-radius:13px;padding:15px 16px;width:100%;color:var(--ink);background:var(--accent);display:inline-flex;align-items:center;justify-content:center;gap:8px}',
'.ic{width:18px;height:18px;flex:none}',
'.btn:hover{filter:brightness(1.08)}.btn.ghost{background:rgba(255,255,255,.1);color:#fff;border:1px solid rgba(255,255,255,.18)}',
'label.file{display:block;text-align:center}input[type=file]{position:absolute;width:1px;height:1px;opacity:0}',
'.zoom{display:none;align-items:center;gap:12px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);border-radius:13px;padding:12px 14px}.zoom.show{display:flex}.zoom span{font-size:12px;color:rgba(255,255,255,.75)}',
'input[type=range]{-webkit-appearance:none;appearance:none;flex:1;height:6px;border-radius:6px;background:rgba(255,255,255,.2);outline:none}',
'input[type=range]::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;border-radius:50%;background:var(--accent);border:3px solid #120a16;cursor:pointer}',
'input[type=range]::-moz-range-thumb{width:24px;height:24px;border-radius:50%;background:var(--accent);border:3px solid #120a16;cursor:pointer}',
'.result{display:none;flex-direction:column;gap:9px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:13px;text-align:center}.result.show{display:flex}.result img{width:100%;border-radius:11px}.tip{font-size:12.5px;color:rgba(255,255,255,.78)}.tip b{color:#fff}',
'.foot{text-align:center;font-size:11px;color:rgba(255,255,255,.5)}',
'.toast{position:fixed;left:50%;bottom:20px;transform:translateX(-50%) translateY(14px);background:#fff;color:#120a16;font-size:13px;font-weight:700;padding:10px 18px;border-radius:22px;opacity:0;pointer-events:none;transition:.25s}.toast.show{opacity:1;transform:translateX(-50%) translateY(0)}',
'</style></head><body><div class="wrap">',
'<header><h1>{{TITLE}}</h1><div class="sub">Add your photo, drag it into place, and save your DP.</div></header>',
'<div class="stage"><div class="box"><canvas id="cv" width="{{CW}}" height="{{CH}}"></canvas><div class="hint" id="hint">Drag to position · slider to zoom</div></div></div>',
'<label class="file"><span class="btn" id="pickBtn"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3Z"/><circle cx="12" cy="13" r="3.5"/></svg><span id="pickTxt">Add your photo</span></span><input type="file" id="file" accept="image/*"></label>',
'<div class="zoom" id="zoomWrap"><span>Zoom</span><input type="range" id="zoom" min="1" max="3.4" step="0.01" value="1"></div>',
'<button class="btn" id="save"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>Save my DP</button>',
'<div class="result" id="result"><img id="out" alt="Your DP"><div class="tip"><b>Press &amp; hold the image</b> to save it to your phone, then post it!</div></div>',
'<div class="foot">Made free with Event DP Maker · your photo never leaves your device.</div>',
'</div><div class="toast" id="toast"></div>',
'<script>',
'(function(){',
'var FRAME_SRC="{{FRAME}}";var CW={{CW}},CH={{CH}};var WIN={x:{{WX}},y:{{WY}},w:{{WW}},h:{{WH}}};',
'var cv=document.getElementById("cv"),ctx=cv.getContext("2d");',
'var frame=new Image(),fr=false,img=null,base=1,zoom=1,ox=0,oy=0;',
'frame.onload=function(){fr=true;draw();};frame.src=FRAME_SRC;',
'function D(id){return document.getElementById(id);}',
'var tT;function toast(m){var e=D("toast");e.textContent=m;e.classList.add("show");clearTimeout(tT);tT=setTimeout(function(){e.classList.remove("show");},1900);}',
'D("file").addEventListener("change",function(e){var f=e.target.files&&e.target.files[0];if(!f)return;var u=URL.createObjectURL(f),im=new Image();im.onload=function(){img=im;URL.revokeObjectURL(u);base=Math.max(WIN.w/img.width,WIN.h/img.height);zoom=1;D("zoom").value=1;center();D("zoomWrap").classList.add("show");D("pickTxt").textContent="Change photo";var h=D("hint");h.classList.add("show");setTimeout(function(){h.classList.remove("show");},2600);draw();};im.src=u;});',
'function dim(){return{w:img.width*base*zoom,h:img.height*base*zoom};}',
'function center(){var d=dim();ox=WIN.x+WIN.w/2-d.w/2;oy=WIN.y+WIN.h/2-d.h/2;clamp();}',
'function clamp(){if(!img)return;var d=dim();ox=Math.min(WIN.x,Math.max(WIN.x+WIN.w-d.w,ox));oy=Math.min(WIN.y,Math.max(WIN.y+WIN.h-d.h,oy));}',
'D("zoom").addEventListener("input",function(e){if(!img)return;var nz=parseFloat(e.target.value),cx=WIN.x+WIN.w/2,cy=WIN.y+WIN.h/2,so=base*zoom,sn=base*nz;ox=cx-((cx-ox)/so)*sn;oy=cy-((cy-oy)/so)*sn;zoom=nz;clamp();draw();});',
'var dg=false,lx=0,ly=0;function rt(){return CW/cv.getBoundingClientRect().width;}',
'cv.addEventListener("pointerdown",function(e){if(!img)return;dg=true;lx=e.clientX;ly=e.clientY;cv.setPointerCapture(e.pointerId);});',
'cv.addEventListener("pointermove",function(e){if(!dg)return;var r=rt();ox+=(e.clientX-lx)*r;oy+=(e.clientY-ly)*r;lx=e.clientX;ly=e.clientY;clamp();draw();});',
'cv.addEventListener("pointerup",function(){dg=false;});cv.addEventListener("pointercancel",function(){dg=false;});',
'function draw(){ctx.clearRect(0,0,CW,CH);if(img){var d=dim();ctx.drawImage(img,ox,oy,d.w,d.h);}else{ctx.fillStyle="#2b2436";ctx.fillRect(WIN.x,WIN.y,WIN.w,WIN.h);ctx.fillStyle="rgba(255,255,255,.4)";ctx.textAlign="center";ctx.textBaseline="middle";ctx.font="600 "+Math.round(WIN.w*0.07)+"px Poppins,sans-serif";ctx.fillText("your photo",WIN.x+WIN.w/2,WIN.y+WIN.h/2);ctx.textAlign="left";ctx.textBaseline="alphabetic";}if(fr)ctx.drawImage(frame,0,0,CW,CH);}',
'D("save").addEventListener("click",function(){if(!img){toast("Add your photo first");D("file").click();return;}draw();cv.toBlob(function(b){var u=URL.createObjectURL(b);D("out").src=u;D("result").classList.add("show");try{var a=document.createElement("a");a.href=u;a.download="my-dp.png";document.body.appendChild(a);a.click();a.remove();}catch(e){}D("result").scrollIntoView({behavior:"smooth",block:"center"});toast("DP ready — save it below");},"image/png");});',
'draw();',
'})();',
'<\/script></body></html>'
  ].join("\n");
})();
