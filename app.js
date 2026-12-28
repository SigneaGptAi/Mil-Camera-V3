(() => {
  const $ = id => document.getElementById(id);
  const video = $('video'), canvas = $('output'), ctx = canvas.getContext('2d', { willReadFrequently: true });
  const viewer = $('viewer');
  let stream = null, raf = null, mode = 'normal', facing = 'environment', recording = null, chunks = [], recorder = null, track = null, zoom = 1;
  let brightness = 100, contrast = 100, saturation = 100;
  const labels = {normal:'NORMAL VISION',night:'NIGHT VISION',infrared:'INFRARED VISION',thermal:'THERMAL VISION',xray:'X-RAY SCAN',mist:'MIST VISION',cyberpunk:'CYBERPUNK VISION',mono:'MONOCHROME',starlight:'STARLIGHT NIGHT',edge:'EDGE DETECTION',dehaze:'DEHAZE PRO',amber:'AMBER SCOPE'};
  const clamp = (v,a=0,b=255) => Math.max(a,Math.min(b,v));
  function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
  function setStatus(on){$('statusDot').classList.toggle('on',on);$('statusText').textContent=on?'CAMERA ONLINE':'CAMERA OFFLINE'}
  function setMode(next){mode=next;$('modeTitle').textContent=labels[next];$('overlayMode').textContent=next.toUpperCase();document.querySelectorAll('.mode-card').forEach(b=>b.classList.toggle('active',b.dataset.mode===next));}
  function enableControls(on){['switchBtn','flashBtn','photoBtn','recordBtn'].forEach(id=>$(id).disabled=!on)}
  async function startCamera(){
    if(!navigator.mediaDevices?.getUserMedia){toast('Browserul nu oferă acces la cameră. Deschide aplicația prin HTTPS.');return}
    try{
      if(stream) stopCamera();
      try {
        stream=await navigator.mediaDevices.getUserMedia({audio:true,video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720}}});
      } catch (audioError) {
        stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:720}}});
      }
      video.srcObject=stream; await video.play(); track=stream.getVideoTracks()[0];
      viewer.classList.add('active');$('placeholder').hidden=true;setStatus(true);enableControls(true);
      $('startBtn').innerHTML='<span>■</span> STOP CAMERA';$('resolution').textContent=`${video.videoWidth} × ${video.videoHeight}`;
      draw();toast('Camera este activă.');
    }catch(e){let m=e.name==='NotAllowedError'?'Permite accesul la cameră în setările browserului.':e.name==='NotFoundError'?'Nu a fost găsită o cameră.':'Nu pot porni camera: '+e.message;toast(m)}
  }
  function stopCamera(){
    if(raf)cancelAnimationFrame(raf);raf=null;
    if(recorder&&recorder.state==='recording')recorder.stop();
    if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;track=null;video.srcObject=null;
    viewer.classList.remove('active');$('placeholder').hidden=false;setStatus(false);enableControls(false);
    $('startBtn').innerHTML='<span>▶</span> START CAMERA';$('resolution').textContent='—';$('flashBtn').classList.remove('selected');
  }
  function pixelEffect(data){
    const d=data.data, w=data.width, h=data.height;
    const b=brightness/100, c=contrast/100, s=saturation/100;
    for(let i=0;i<d.length;i+=4){
      let r=d[i]*b,g=d[i+1]*b,bl=d[i+2]*b;
      const avg=.299*r+.587*g+.114*bl;
      r=avg+(r-avg)*s;g=avg+(g-avg)*s;bl=avg+(bl-avg)*s;
      r=(r-128)*c+128;g=(g-128)*c+128;bl=(bl-128)*c+128;
      if(mode==='night'){const lum=.299*r+.587*g+.114*bl; r=lum*.16;g=lum*1.35;bl=lum*.28;}
      else if(mode==='infrared'){const lum=.299*r+.587*g+.114*bl;r=lum*1.12;g=lum*.84;bl=lum*.72;}
      else if(mode==='thermal'){const lum=(.299*r+.587*g+.114*bl)/255; r=clamp(255*Math.min(1,Math.max(0,(lum-.25)*2.8)));g=clamp(255*(1-Math.abs(lum-.55)*2.4));bl=clamp(255*(1-lum)*Math.min(1,lum*2.8));}
      else if(mode==='xray'){const lum=255-(.299*r+.587*g+.114*bl);r=lum*.72;g=lum*.94;bl=lum*1.18;}
      else if(mode==='mist'){const lum=.299*r+.587*g+.114*bl;r=clamp((r-lum)*1.5+lum*1.18);g=clamp((g-lum)*1.5+lum*1.18);bl=clamp((bl-lum)*1.5+lum*1.18);}
      else if(mode==='cyberpunk'){const lum=.299*r+.587*g+.114*bl;r=clamp(r*1.35+bl*.2);g=clamp(g*.55+lum*.12);bl=clamp(bl*1.4+r*.08);}
      else if(mode==='mono'){const lum=.299*r+.587*g+.114*bl;r=g=bl=lum;}
      else if(mode==='starlight'){const lum=.299*r+.587*g+.114*bl;const lifted=Math.sqrt(Math.max(0,lum/255))*255;r=lifted*.28;g=lifted*1.12;bl=lifted*.42;}
      else if(mode==='dehaze'){const lum=.299*r+.587*g+.114*bl;r=clamp((r-lum)*1.75+lum*1.22);g=clamp((g-lum)*1.75+lum*1.22);bl=clamp((bl-lum)*1.75+lum*1.22);}
      else if(mode==='amber'){const lum=.299*r+.587*g+.114*bl;r=lum*1.18;g=lum*.78;bl=lum*.36;}
      else if(mode==='edge'){const lum=.299*r+.587*g+.114*bl;const edge=Math.abs(lum-128)*2.1;r=edge*.45;g=edge*.88;bl=edge;}
      d[i]=clamp(r);d[i+1]=clamp(g);d[i+2]=clamp(bl);
    }
    return data;
  }
  function draw(){
    if(!stream||video.readyState<2)return;
    const vw=video.videoWidth,vh=video.videoHeight;if(!vw||!vh){raf=requestAnimationFrame(draw);return}
    if(canvas.width!==vw||canvas.height!==vh){canvas.width=vw;canvas.height=vh}
    ctx.save();ctx.clearRect(0,0,vw,vh);
    const sw=vw/zoom,sh=vh/zoom,sx=(vw-sw)/2,sy=(vh-sh)/2;
    if(facing==='user'){ctx.translate(vw,0);ctx.scale(-1,1);}
    ctx.drawImage(video,sx,sy,sw,sh,0,0,vw,vh);ctx.restore();
    try{const img=ctx.getImageData(0,0,vw,vh);ctx.putImageData(pixelEffect(img),0,0)}catch(e){console.warn(e)}
    if(mode==='xray'){ctx.save();ctx.globalCompositeOperation='screen';ctx.strokeStyle='#8de9ff';ctx.globalAlpha=.22;ctx.lineWidth=1;for(let y=0;y<vh;y+=5){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(vw,y);ctx.stroke()}ctx.restore()}
    if(mode==='mist'){const g=ctx.createLinearGradient(0,0,vw,vh);g.addColorStop(0,'#c9e8ef10');g.addColorStop(1,'#e5f4ff20');ctx.fillStyle=g;ctx.fillRect(0,0,vw,vh)}
    raf=requestAnimationFrame(draw);
  }
  $('startBtn').addEventListener('click',()=>stream?stopCamera():startCamera());
  document.querySelectorAll('.mode-card').forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
  $('switchBtn').addEventListener('click',()=>{facing=facing==='environment'?'user':'environment';startCamera()});
  $('flashBtn').addEventListener('click',async()=>{if(!track)return;const caps=track.getCapabilities?.();if(!caps?.torch){toast('Lanterna nu este disponibilă pe această cameră/browser.');return}try{const enabled=!$('flashBtn').classList.contains('selected');await track.applyConstraints({advanced:[{torch:enabled}]});$('flashBtn').classList.toggle('selected',enabled)}catch(e){toast('Nu pot activa lanterna pe acest dispozitiv.')}});
  $('photoBtn').addEventListener('click',()=>{if(!stream)return;canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob);download(url,`mil-camera-${Date.now()}.png`);addGallery(url,'PHOTO')},'image/png')});
  $('recordBtn').addEventListener('click',()=>{
    if(!stream)return;
    if(recorder?.state==='recording'){recorder.stop();return}
    if(!window.MediaRecorder){toast('Înregistrarea video nu este suportată de acest browser.');return}
    try{const mime=['video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'].find(t=>MediaRecorder.isTypeSupported(t));const out=canvas.captureStream(24);
      stream.getAudioTracks().forEach(audioTrack=>out.addTrack(audioTrack));
      recorder=new MediaRecorder(out,mime?{mimeType:mime}:{});chunks=[];
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
      recorder.onstop=()=>{const blob=new Blob(chunks,{type:recorder.mimeType||'video/webm'});const url=URL.createObjectURL(blob);download(url,`mil-camera-${Date.now()}.webm`);addGallery(url,'VIDEO');$('recIndicator').classList.remove('visible');$('recordBtn').classList.remove('selected');$('recordBtn').textContent='●';toast('Înregistrare salvată.')};
      recorder.start();$('recIndicator').classList.add('visible');$('recordBtn').classList.add('selected');$('recordBtn').textContent='■';toast('Înregistrare pornită.');
    }catch(e){toast('Nu am putut porni înregistrarea.')}
  });
  function download(url,name){const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove()}
  function addGallery(url,type){const empty=document.querySelector('.empty-gallery');if(empty)empty.remove();const item=document.createElement('div');item.className='gallery-item';if(type==='PHOTO'){const img=document.createElement('img');img.src=url;item.appendChild(img)}else{const v=document.createElement('video');v.src=url;v.controls=true;item.appendChild(v)}const label=document.createElement('div');label.className='kind';label.textContent=type+' · '+new Date().toLocaleTimeString();item.appendChild(label);$('gallery').prepend(item)}
  [['brightness','brightnessVal','%'],['contrast','contrastVal','%'],['saturation','saturationVal','%']].forEach(([id,out,suffix])=>$(id).addEventListener('input',e=>{window[id]=Number(e.target.value);if(id==='brightness')brightness=window[id];if(id==='contrast')contrast=window[id];if(id==='saturation')saturation=window[id];$(out).textContent=e.target.value+suffix}));
  $('zoom').addEventListener('input',e=>{zoom=Number(e.target.value);$('zoomVal').textContent=zoom.toFixed(1)+'×'});
  $('resetBtn').addEventListener('click',()=>{brightness=contrast=saturation=100;zoom=1;[['brightness',100],['contrast',100],['saturation',100],['zoom',1]].forEach(([id,v])=>{$(id).value=v});$('brightnessVal').textContent=$('contrastVal').textContent=$('saturationVal').textContent='100%';$('zoomVal').textContent='1.0×';setMode('normal');toast('Setările au fost resetate.')});
  $('clearGalleryBtn').addEventListener('click',()=>{$('gallery').innerHTML='<div class="empty-gallery">Nicio captură în această sesiune.</div>'});
  $('settingsBtn').addEventListener('click',()=>toast('Procesarea are loc local în browser. Accesul la cameră necesită HTTPS și permisiune.'));
  $('listCamerasBtn').addEventListener('click', async()=>{
    if(!navigator.mediaDevices?.enumerateDevices){$('cameraListStatus').textContent='Browserul nu permite enumerarea camerelor.';return}
    try{
      const devices=await navigator.mediaDevices.enumerateDevices();
      const cams=devices.filter(d=>d.kind==='videoinput');
      $('cameraListStatus').textContent=cams.length?`${cams.length} cameră(e) detectată(e): `+cams.map((d,i)=>d.label||`Camera ${i+1}`).join(', '):'Nu a fost detectată nicio cameră. Acordă permisiunea camerei și încearcă din nou.';
      toast(cams.length?`Am detectat ${cams.length} cameră(e).`:'Nu am detectat camere suplimentare.');
    }catch(e){$('cameraListStatus').textContent='Eroare la detectarea camerelor.'}
  });
  $('listCamerasText').addEventListener('click',()=>$('listCamerasBtn').click());
  let installPrompt=null;window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;$('installBtn').hidden=false});
  $('installBtn').addEventListener('click',async()=>{if(!installPrompt)return;installPrompt.prompt();await installPrompt.userChoice;installPrompt=null;$('installBtn').hidden=true});
  if('serviceWorker'in navigator && location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
  setMode('normal');setStatus(false);
})();