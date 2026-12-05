const $=id=>document.getElementById(id);const pages=[...document.querySelectorAll('.page')];function route(){const id=(location.hash||'#home').slice(1);const page=pages.find(p=>p.id===id)||$('home');pages.forEach(p=>p.classList.toggle('active',p===page));document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('active',a.dataset.page===id));const target=$(id);if(target&&target!==page){setTimeout(()=>target.scrollIntoView({behavior:'smooth',block:'start'}),0)}else window.scrollTo(0,0);if(id==='weather'){setTimeout(()=>{initWeatherMap();weatherMap?.invalidateSize()},120)}}window.addEventListener('hashchange',route);$('menu').onclick=()=>$('nav').classList.toggle('open');$('year').textContent=new Date().getFullYear();function utc(){const d=new Date();const t=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(d);$('headerUtc').textContent=t+'Z';$('heroUtc').textContent=t;$('heroDate').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'long',day:'2-digit',month:'long',year:'numeric'}).format(d)}utc();setInterval(utc,1000);
const weatherStations=[
 ['EGLL','London Heathrow',51.47,-0.4543],['EGKK','London Gatwick',51.1537,-0.1821],['EIDW','Dublin',53.4213,-6.2701],['LFPG','Paris CDG',49.0097,2.5479],['LFPO','Paris Orly',48.7262,2.3652],['EBBR','Brussels',50.9014,4.4844],['EHAM','Amsterdam',52.3105,4.7683],['EDDF','Frankfurt',50.0379,8.5622],['EDDM','Munich',48.3538,11.7861],['EDDH','Hamburg',53.6304,9.9882],['LSZH','Zurich',47.4581,8.5555],['LOWW','Vienna',48.1103,16.5697],['LKPR','Prague',50.1008,14.26],['EPWA','Warsaw',52.1657,20.9671],['EKCH','Copenhagen',55.6181,12.656],['ENGM','Oslo',60.1939,11.1004],['ESSA','Stockholm',59.6519,17.9186],['EFHK','Helsinki',60.3172,24.9633],['LEMD','Madrid',40.4983,-3.5676],['LEBL','Barcelona',41.2974,2.0833],['LPPT','Lisbon',38.7742,-9.1342],['LIRF','Rome Fiumicino',41.8003,12.2389],['LIMC','Milan Malpensa',45.6306,8.7281],['LGAV','Athens',37.9364,23.9445],['LGSA','Chania',35.5317,24.1497],['LCLK','Larnaca',34.8751,33.6249],['LTBA','Istanbul',40.9769,28.8146],['LTFM','Istanbul Airport',41.2753,28.7519],['LPPR','Porto',41.2481,-8.6814],['LROP','Bucharest',44.5711,26.085]
];
let weatherMap=null,weatherMarkers=[],windMarkers=[],radarLayer=null,satelliteLayer=null,streetLayer=null,weatherData=[],weatherMapLayer='wind',radarFrames=[];
let gridWeather=[],gridPoints=[],weatherCanvas=null,weatherCtx=null;
function buildWeatherGrid(){
 gridPoints=[];for(let lat=28;lat<=64;lat+=2)for(let lon=-12;lon<=36;lon+=2)gridPoints.push([lat,lon]);
}
function ensureWeatherCanvas(){
 if(weatherCanvas||!weatherMap)return;
 weatherCanvas=document.createElement('canvas');weatherCanvas.className='weather-field-canvas';
 Object.assign(weatherCanvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',pointerEvents:'none',zIndex:'450'});
 weatherMap.getContainer().style.position='relative';weatherMap.getContainer().appendChild(weatherCanvas);weatherCtx=weatherCanvas.getContext('2d',{alpha:true});
 const redraw=()=>{resizeWeatherCanvas();drawWeatherField()};weatherMap.on('move zoom resize',redraw);window.addEventListener('resize',redraw);resizeWeatherCanvas();
}
function resizeWeatherCanvas(){
 if(!weatherCanvas||!weatherMap)return;const s=weatherMap.getSize(),dpr=Math.min(devicePixelRatio||1,2);
 weatherCanvas.width=Math.round(s.x*dpr);weatherCanvas.height=Math.round(s.y*dpr);weatherCanvas.style.width=s.x+'px';weatherCanvas.style.height=s.y+'px';weatherCtx.setTransform(dpr,0,0,dpr,0,0);
}
function getGridValue(lat,lon,key,h){
 const fy=(lat-28)/2,fx=(lon+12)/2,y0=Math.floor(fy),x0=Math.floor(fx),y1=y0+1,x1=x0+1;
 if(y0<0||x0<0||y1>18||x1>24)return null;
 const at=(y,x)=>gridWeather[y*25+x]?.values?.[key]?.[h],q00=at(y0,x0),q10=at(y0,x1),q01=at(y1,x0),q11=at(y1,x1);
 if([q00,q10,q01,q11].some(v=>v==null))return null;const tx=fx-x0,ty=fy-y0;
 return q00*(1-tx)*(1-ty)+q10*tx*(1-ty)+q01*(1-tx)*ty+q11*tx*ty;
}
function drawWeatherField(){
 if(!weatherMap||!weatherCanvas||!weatherCtx||!gridWeather.length)return;
 const s=weatherMap.getSize(),w=s.x,hh=s.y,h=weatherTimeIndex();if(!w||!hh)return;
 if(weatherMapLayer==='wind'||!['temperature','cloud','precipitation'].includes(weatherMapLayer)){weatherCtx.clearRect(0,0,w,hh);return}
 const step=5,cols=Math.ceil(w/step),rows=Math.ceil(hh/step),img=weatherCtx.createImageData(cols,rows),data=img.data;
 for(let y=0;y<rows;y++)for(let x=0;x<cols;x++){
  const ll=weatherMap.containerPointToLatLng([x*step+step/2,y*step+step/2]);let v=null;
  const key=weatherMapLayer==='temperature'?'temperature_2m':weatherMapLayer==='cloud'?'cloud_cover':'precipitation';
  v=getGridValue(ll.lat,ll.lng,key,h);if(v==null)continue;let c;
  if(key==='temperature_2m')c=v<0?[70,110,220,110]:v<8?[55,170,220,110]:v<16?[70,190,135,110]:v<24?[235,190,65,120]:[225,85,65,130];
  else if(key==='cloud_cover')c=[180,202,220,Math.round(15+Math.max(0,Math.min(100,v))*1.5)];
  else c=v<.1?[0,0,0,0]:v<.5?[80,190,235,130]:v<2?[35,135,220,155]:v<5?[35,185,115,175]:v<10?[235,205,55,190]:[225,75,65,205];
  const i=(y*cols+x)*4;data[i]=c[0];data[i+1]=c[1];data[i+2]=c[2];data[i+3]=c[3];
 }
 const off=document.createElement('canvas');off.width=cols;off.height=rows;off.getContext('2d').putImageData(img,0,0);weatherCtx.clearRect(0,0,w,hh);weatherCtx.imageSmoothingEnabled=true;weatherCtx.drawImage(off,0,0,w,hh);
}
let windParticles=[],windAnimFrame=null,lastWindFrame=0;
function resetWindParticles(){
 if(!weatherMap)return;
 const s=weatherMap.getSize();
 const count=Math.min(1900,Math.max(500,Math.round(s.x*s.y/420)));
 windParticles=Array.from({length:count},()=>({
  x:Math.random()*s.x,y:Math.random()*s.y,age:Math.random()*90,
  trail:Array.from({length:10},()=>null)
 }));
 windParticles.forEach(p=>{p.trail=Array.from({length:10},()=>({x:p.x,y:p.y}))});
}
function windVectorAt(x,y,h){
 const ll=weatherMap.containerPointToLatLng([x,y]);
 const speed=getGridValue(ll.lat,ll.lng,'wind_speed_10m',h);
 const direction=getGridValue(ll.lat,ll.lng,'wind_direction_10m',h);
 if(speed==null||direction==null)return null;
 // Meteorological direction is where wind comes FROM; particles travel TO.
 const bearing=(direction+180)*Math.PI/180;
 return {speed,vx:Math.sin(bearing),vy:-Math.cos(bearing)};
}
function windColour(speed){
 if(speed>=30)return [255,163,111];
 if(speed>=20)return [255,224,132];
 if(speed>=10)return [104,231,218];
 return [183,242,255];
}
function animateWind(ts){
 if(!weatherMap||weatherMapLayer!=='wind'||!gridWeather.length){windAnimFrame=null;return}
 if(ts-lastWindFrame<32){windAnimFrame=requestAnimationFrame(animateWind);return}
 lastWindFrame=ts;
 const size=weatherMap.getSize(),ctx=weatherCtx,h=weatherTimeIndex();
 // Fade the previous frame gently, leaving a short, continuous particle trail.
 ctx.save();ctx.globalCompositeOperation='destination-in';ctx.fillStyle='rgba(0,0,0,.90)';ctx.fillRect(0,0,size.x,size.y);ctx.restore();
 ctx.lineCap='round';ctx.lineJoin='round';
 windParticles.forEach(p=>{
  const v1=windVectorAt(p.x,p.y,h);
  if(!v1||v1.speed<1.2||p.x<0||p.y<0||p.x>size.x||p.y>size.y||p.age>145){
   p.x=Math.random()*size.x;p.y=Math.random()*size.y;p.age=0;
   p.trail.forEach(q=>{q.x=p.x;q.y=p.y});return;
  }
  const step=Math.min(3.8,Math.max(.7,v1.speed/16))*1.65;
  // Midpoint integration bends paths smoothly as the wind field changes.
  const midX=p.x+v1.vx*step*.5,midY=p.y+v1.vy*step*.5;
  const v2=windVectorAt(midX,midY,h)||v1;
  const nx=p.x+v2.vx*step,ny=p.y+v2.vy*step;
  p.trail.push({x:p.x,y:p.y});if(p.trail.length>13)p.trail.shift();
  p.x=nx;p.y=ny;p.age++;
  const rgb=windColour(v1.speed);
  // Draw a tapered streamline: dim at the tail, bright at the moving head.
  for(let i=1;i<p.trail.length;i++){
   const prev=p.trail[i-1],cur=p.trail[i],t=i/(p.trail.length-1);
   const alpha=.10+t*.62;
   ctx.strokeStyle='rgba('+rgb.join(',')+','+alpha+')';
   ctx.lineWidth=.65+t*1.35;
   ctx.beginPath();ctx.moveTo(prev.x,prev.y);ctx.lineTo(cur.x,cur.y);ctx.stroke();
  }
  ctx.shadowColor='rgba('+rgb.join(',')+',.9)';ctx.shadowBlur=5;
  ctx.fillStyle='rgba('+rgb.join(',')+',.95)';
  ctx.beginPath();ctx.arc(p.x,p.y,1.05+Math.min(v1.speed,35)/35*.55,0,Math.PI*2);ctx.fill();
  ctx.shadowBlur=0;
 });
 windAnimFrame=requestAnimationFrame(animateWind);
}
function startWindAnimation(){
 if(!weatherCtx||!gridWeather.length||weatherMapLayer!=='wind')return;
 if(windAnimFrame)cancelAnimationFrame(windAnimFrame);
 resizeWeatherCanvas();weatherCtx.clearRect(0,0,weatherMap.getSize().x,weatherMap.getSize().y);
 resetWindParticles();lastWindFrame=0;windAnimFrame=requestAnimationFrame(animateWind);
}
async function loadWeatherGrid(){
 buildWeatherGrid();
 const vars='temperature_2m,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m';
 const batches=[];for(let i=0;i<gridPoints.length;i+=40)batches.push(gridPoints.slice(i,i+40));
 const collected=[];
 try{
  for(const batch of batches){
   const lat=batch.map(p=>p[0]).join(','),lon=batch.map(p=>p[1]).join(',');
   const url='https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&hourly='+vars+'&forecast_days=2&timezone=UTC&wind_speed_unit=kn';
   let response=null,lastError=null;
   for(let attempt=0;attempt<3;attempt++){
    try{response=await fetch(url);if(response.ok)break;lastError=new Error('Forecast service HTTP '+response.status);}
    catch(err){lastError=err;}
    await new Promise(resolve=>setTimeout(resolve,500*(attempt+1)));
   }
   if(!response||!response.ok)throw lastError||new Error('Forecast request failed');
   const payload=await response.json(),items=Array.isArray(payload)?payload:[payload];
   if(items.length!==batch.length)throw new Error('Forecast grid returned '+items.length+' of '+batch.length+' requested points');
   collected.push(...items);
  }
  gridWeather=collected.map((d,i)=>({lat:gridPoints[i][0],lon:gridPoints[i][1],values:d.hourly||{}}));
  ensureWeatherCanvas();resizeWeatherCanvas();drawWeatherField();
  if(weatherMapLayer==='wind')startWindAnimation();
  const status=$('mapStatus');if(status)status.textContent='Weather graphics loaded · '+gridWeather.length+' forecast grid points · Open-Meteo';
 }catch(e){
  gridWeather=[];const status=$('mapStatus');if(status)status.textContent='Weather graphics could not load: '+(e?.message||'Unknown forecast error');
 }
}
function initWeatherMap(){
 if(weatherMap||!$('weatherMap')||!window.L)return;
 weatherMap=L.map('weatherMap',{zoomControl:true}).setView([49.2,15.2],4);
 streetLayer=L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).addTo(weatherMap);
 satelliteLayer=L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}',{maxZoom:18,attribution:'Imagery © Esri'});
 weatherStations.forEach(st=>{const m=L.marker([st[2],st[3]],{icon:L.divIcon({className:'',html:'<span class="airport-dot"></span>',iconSize:[12,12],iconAnchor:[6,6]})}).addTo(weatherMap);m.bindPopup('<b>'+st[0]+' · '+st[1]+'</b><br>Loading forecast…');m.bindTooltip(st[0]);m.on('click',()=>showStationPopup(m,st));weatherMarkers.push({marker:m,station:st})});
 $('weatherMap').style.background='#d8e2e8';
 loadEuropeanWeather();loadRadarFrames();loadWeatherGrid();
}
function weatherTimeIndex(){return Math.max(0,Math.min(24,Number($('weatherHour')?.value||0)))}
function showStationPopup(marker,st){
 const ix=weatherStations.findIndex(x=>x[0]===st[0]),d=weatherData[ix];if(!d){marker.setPopupContent('<b>'+st[0]+'</b><br>Forecast data unavailable.');return}
 const h=weatherTimeIndex(),hourly=d.hourly||{},at=k=>hourly[k]?.[h]??'—';
 marker.setPopupContent('<b>'+st[0]+' · '+st[1]+'</b><br><span class="weather-value">'+at('temperature_2m')+' °C</span> · Wind '+at('wind_speed_10m')+' km/h<br>Direction '+at('wind_direction_10m')+'° · Gust '+at('wind_gusts_10m')+' km/h<br>Cloud '+at('cloud_cover')+'% · Rain '+at('precipitation')+' mm<br>MSL pressure '+at('pressure_msl')+' hPa<br><small>Open-Meteo model · '+(hourly.time?.[h]||'')+' UTC</small>');
}
async function loadEuropeanWeather(){
 const status=$('mapStatus');try{
  const lat=weatherStations.map(x=>x[2]).join(','),lon=weatherStations.map(x=>x[3]).join(',');
  const vars='temperature_2m,relative_humidity_2m,dew_point_2m,precipitation,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m';
  const url='https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&current='+vars+'&hourly='+vars+'&forecast_days=2&forecast_hours=25&timezone=UTC&wind_speed_unit=kn';
  const response=await fetch(url);if(!response.ok)throw new Error('Weather forecast service returned '+response.status);
  const payload=await response.json();weatherData=Array.isArray(payload)?payload:[payload];updateWeatherOverlay();
  const stamp=weatherData[0]?.current?.time||'';
  status.textContent='Model updated '+stamp.replace('T',' ')+' UTC · '+weatherData.length+' European airports';
 }catch(e){status.textContent='Forecast unavailable: '+e.message;}}
function updateWeatherOverlay(){
 const h=weatherTimeIndex();$('weatherHourLabel').textContent=h===0?'Now':'+'+h+' h';drawWeatherField();if(weatherMapLayer==='wind')startWindAnimation();
 weatherMarkers.forEach(({marker,station},i)=>{const d=weatherData[i];if(!d)return;const v=d.hourly||{},temp=v.temperature_2m?.[h],cloud=v.cloud_cover?.[h],wind=v.wind_speed_10m?.[h],dir=v.wind_direction_10m?.[h];
 let color='#58b7d8',label='';
 if(weatherMapLayer==='temperature'){color=temp<0?'#77a8ed':temp<10?'#69c8d9':temp<20?'#e4c66d':'#e58c58';label=temp+'°'}
 else if(weatherMapLayer==='cloud'){color=cloud>75?'#8b9eae':cloud>40?'#6c9eb5':'#e2c87b';label=cloud+'%'}
 else {color=wind>25?'#e28d6d':wind>12?'#e4c56f':'#68cba5';label=wind+' kt'}
 marker.setIcon(L.divIcon({className:'',html:'<span class="airport-dot" style="background:'+color+';width:14px;height:14px;display:block"></span>',iconSize:[16,16],iconAnchor:[8,8]}));
 marker.setTooltipContent(station[0]+' · '+label);
 if(marker.isPopupOpen())showStationPopup(marker,station);
 });
 windMarkers.forEach(m=>weatherMap.removeLayer(m));windMarkers=[];
 if(weatherMapLayer==='wind')weatherStations.forEach((st,i)=>{const d=weatherData[i],v=d?.hourly;if(!v)return;const dir=v.wind_direction_10m?.[h],spd=v.wind_speed_10m?.[h];if(dir==null)return;const icon=L.divIcon({className:'',html:'<span class="wind-arrow" style="display:block;transform:rotate('+((dir+180)%360)+'deg)">➤</span>',iconSize:[22,22],iconAnchor:[11,11]});windMarkers.push(L.marker([st[2],st[3]],{icon,interactive:false}).addTo(weatherMap));});
 $('mapLegend').textContent=weatherMapLayer==='wind'?'Wind arrows show forecast flow direction; wind arrows across the map show forecast direction and speed. Airport markers show station conditions.':weatherMapLayer==='temperature'?'Shaded colour field shows forecast 2 m temperature across Europe. Click an airport for exact model values.':weatherMapLayer==='cloud'?'Shaded field shows forecast total cloud cover across Europe. Click an airport for exact model values.':weatherMapLayer==='precipitation'?'Forecast precipitation intensity shading; colour bands are indicative, not a calibrated mm/h legend.':weatherMapLayer==='radar'?'Radar reflectivity mosaic from RainViewer. Coverage varies and radar is not a forecast.':weatherMapLayer==='satellite'?'Satellite imagery base map. Weather model airport markers remain available.':'Street map with European airport weather markers.';
}
async function loadRadarFrames(){
 try{const r=await fetch('https://api.rainviewer.com/public/weather-maps.json');if(!r.ok)throw new Error('Radar feed unavailable');const d=await r.json();radarFrames=d.radar?.past||[];if(!radarFrames.length)throw new Error('No recent radar frames');const frame=radarFrames[radarFrames.length-1];const url=d.host+frame.path+'/256/{z}/{x}/{y}/2/1_0.png';radarLayer=L.tileLayer(url,{opacity:.62,maxZoom:7,attribution:'Weather radar © RainViewer'});if(weatherMapLayer==='radar'&&weatherMap&&!weatherMap.hasLayer(radarLayer))radarLayer.addTo(weatherMap);$('mapStatus').textContent='Radar frame '+new Date(frame.time*1000).toISOString().slice(11,16)+' UTC · RainViewer';}catch(e){$('mapStatus').textContent='Radar unavailable: '+e.message;}}
function setWeatherMapLayer(layer){
 weatherMapLayer=layer;document.querySelectorAll('[data-map-layer]').forEach(b=>b.classList.toggle('active',b.dataset.mapLayer===layer));document.querySelectorAll('[data-key-layer]').forEach(k=>k.classList.toggle('active',k.dataset.keyLayer===layer));
 if(!weatherMap)return;
 if(radarLayer&&weatherMap.hasLayer(radarLayer))weatherMap.removeLayer(radarLayer);
 if(weatherMap.hasLayer(satelliteLayer))weatherMap.removeLayer(satelliteLayer);
 if(weatherMap.hasLayer(streetLayer))weatherMap.removeLayer(streetLayer);
 if(layer==='radar'){streetLayer.addTo(weatherMap);if(radarLayer)radarLayer.addTo(weatherMap);}
 else if(layer==='satellite')satelliteLayer.addTo(weatherMap);
 else streetLayer.addTo(weatherMap);
 updateWeatherOverlay();if(layer==='wind')startWindAnimation();else if(windAnimFrame){cancelAnimationFrame(windAnimFrame);windAnimFrame=null}
}
document.querySelectorAll('[data-map-layer]').forEach(b=>b.addEventListener('click',()=>setWeatherMapLayer(b.dataset.mapLayer)));
route();
window.addEventListener('load',()=>{if(location.hash==='#weather'){if(!window.L){$('mapStatus').textContent='Map library failed to load. Refresh the page or check CDN access.';return}initWeatherMap();setTimeout(()=>weatherMap?.invalidateSize(),250)}});
$('weatherHour')?.addEventListener('input',updateWeatherOverlay);

$('notamSearch').onclick=()=>{$('notamResult').textContent='No live NOTAM provider is configured. No NOTAM data has been retrieved.'};
async function weather(type,icao){const r=await fetch('/api/weather?type='+type+'&icao='+encodeURIComponent(icao));const j=await r.json();if(!r.ok)throw new Error(j.error||'Weather request failed');return j}
async function fetchReport(type){const icao=$('weatherIcao').value.trim().toUpperCase();if(!/^[A-Z]{4}$/.test(icao)){$('weatherStatus').textContent='Enter a valid four-letter ICAO code.';return}const button=$(type==='metar'?'fetchMetar':'fetchTaf');button.disabled=true;$('weatherStatus').textContent='Contacting NOAA Aviation Weather Center…';try{const d=await weather(type,icao);$(type==='metar'?'metarOutput':'tafOutput').value=d.raw||d.message||'No report returned.';$('weatherStatus').textContent=(d.raw?'Report retrieved':'No report available')+' · '+icao+' · '+(d.retrievedAt?new Date(d.retrievedAt).toISOString():'');}catch(e){$('weatherStatus').textContent=e.message}finally{button.disabled=false}}
$('fetchMetar').onclick=()=>fetchReport('metar');$('fetchTaf').onclick=()=>fetchReport('taf');
let briefAirports=[];$('addBrief').onclick=()=>{const v=$('briefIcao').value.trim().toUpperCase();if(!/^[A-Z]{4}$/.test(v)){ $('briefStatus').textContent='Enter a valid four-letter ICAO code.';return}if(!briefAirports.includes(v))briefAirports.push(v);$('briefIcao').value='';renderBrief()};
function renderBrief(){$('briefList').innerHTML=briefAirports.length?briefAirports.map(a=>'<span class="brief-chip">'+a+' <button data-remove="'+a+'" aria-label="Remove '+a+'">×</button></span>').join(''):'<span class="muted">No airports added yet.</span>';document.querySelectorAll('[data-remove]').forEach(b=>b.onclick=()=>{briefAirports=briefAirports.filter(x=>x!==b.dataset.remove);renderBrief()})}
$('buildBrief').onclick=async()=>{if(!briefAirports.length){$('briefStatus').textContent='Add at least one airport.';return}const b=$('buildBrief');b.disabled=true;$('briefStatus').textContent='Fetching raw reports…';const w=window.open('','_blank');if(!w){$('briefStatus').textContent='Allow pop-ups to open the printable briefing.';b.disabled=false;return}w.document.write('<!doctype html><title>Preparing AeroDesk briefing…</title><p>Fetching raw weather reports…</p>');const reports=[];for(const icao of briefAirports){const item={icao,metar:'No report returned',taf:'No report returned'};for(const t of ['metar','taf'])try{const d=await weather(t,icao);item[t]=d.raw||d.message||'No report returned';}catch(e){item[t]='Retrieval error: '+e.message}reports.push(item)}const retrieved=new Date().toISOString();w.document.open();w.document.write('<!doctype html><html><head><title>AeroDesk PIC Weather Briefing</title><style>body{font:12px Arial;color:#111;margin:18mm}h1{font-size:20px}h2{font-size:14px;margin:20px 0 6px}pre{white-space:pre-wrap;font:11px monospace;border-bottom:1px solid #bbb;padding:8px 0}.meta{font-size:10px;color:#555}@page{size:A4;margin:16mm}</style></head><body><h1>PIC WEATHER BRIEFING</h1><div class="meta">Retrieved UTC: '+retrieved+' · Source: NOAA Aviation Weather Center · RAW REPORTS ONLY</div>'+reports.map(x=>'<h2>'+x.icao+'</h2><b>RAW METAR</b><pre>'+escapeHtml(x.metar)+'</pre><b>RAW TAF</b><pre>'+escapeHtml(x.taf)+'</pre>').join('')+'<script>window.onload=()=>window.print()<\/script></body></html>');w.document.close();$('briefStatus').textContent='Briefing prepared. Use the print dialog to save as PDF.';b.disabled=false};
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
$('calculateDelay').onclick=()=>{const a=$('scheduledTime').value,b=$('actualTime').value;if(!a||!b){$('delayResult').innerHTML='—<small>ENTER BOTH TIMES</small>';return}const m=s=>{const [h,n]=s.split(':').map(Number);return h*60+n};let d=m(b)-m(a);if(d>720)d-=1440;if(d< -720)d+=1440;$('delayResult').innerHTML=(d>0?'+':'')+d+'<small>'+(d>0?'MINUTES LATE':d<0?'MINUTES EARLY':'ON TIME')+'</small>'};$('clearDelay').onclick=()=>{$('scheduledTime').value='';$('actualTime').value='';$('delayResult').innerHTML='—<small>DELAY IN MINUTES</small>'};
const codes=[["06","OA","Others","No gate or stand available due to own airline activity"],["09","SG","Others","Scheduled ground time below declared minimum"],["11","PD","Passenger and Baggage","Late check-in after acceptance deadline"],["12","PL","Passenger and Baggage","Check-in congestion"],["13","PE","Passenger and Baggage","Passenger or baggage check-in error"],["14","PO","Passenger and Baggage","Oversales or booking error"],["15","PH","Passenger and Baggage","Boarding discrepancy, paging or missing passenger"],["16","PS","Passenger and Baggage","Passenger convenience, VIP or commercial request"],["17","PC","Passenger and Baggage","Late or incorrect catering order"],["18","PB","Passenger and Baggage","Baggage processing or sorting"],["19","PW","Passenger and Baggage","Reduced-mobility passenger handling"],["21","CD","Cargo and Mail","Cargo documentation error"],["22","CP","Cargo and Mail","Late cargo positioning"],["23","CC","Cargo and Mail","Late cargo acceptance"],["24","CI","Cargo and Mail","Inadequate cargo packing"],["25","CO","Cargo and Mail","Cargo oversales or booking error"],["26","CU","Cargo and Mail","Late warehouse preparation"],["27","CE","Cargo and Mail","Mail documentation or packing"],["28","CL","Cargo and Mail","Late mail positioning"],["29","CA","Cargo and Mail","Late mail acceptance"],["31","GD","Aircraft and Ramp Handling","Late or inaccurate aircraft documentation"],["32","GL","Aircraft and Ramp Handling","Loading or unloading; special loads or staffing"],["33","GE","Aircraft and Ramp Handling","Loading equipment unavailable or unserviceable"],["34","GS","Aircraft and Ramp Handling","Servicing equipment or staffing unavailable"],["35","GC","Aircraft and Ramp Handling","Aircraft cleaning"],["36","GF","Aircraft and Ramp Handling","Fuelling or defuelling"],["37","GB","Aircraft and Ramp Handling","Catering delivery or loading"],["38","GU","Aircraft and Ramp Handling","ULD availability or serviceability"],["39","GT","Aircraft and Ramp Handling","Ground technical equipment unavailable"],["41","TD","Technical and Aircraft Equipment","Aircraft defect"],["42","TM","Technical and Aircraft Equipment","Scheduled maintenance release delay"],["43","TN","Technical and Aircraft Equipment","Unscheduled maintenance or additional checks"],["44","TS","Technical and Aircraft Equipment","Spares or maintenance equipment unavailable"],["45","TA","Technical and Aircraft Equipment","AOG spares transfer"],["46","TC","Technical and Aircraft Equipment","Aircraft change for technical reasons"],["47","TL","Technical and Aircraft Equipment","Standby aircraft unavailable for technical reasons"],["48","TV","Technical and Aircraft Equipment","Scheduled cabin configuration adjustment"],["51","DF","Damage and Automated Equipment","Damage during flight operations"],["52","DG","Damage and Automated Equipment","Damage during ground operations"],["55","ED","Damage and Automated Equipment","Departure control system"],["56","EC","Damage and Automated Equipment","Cargo preparation or documentation system"],["57","EF","Damage and Automated Equipment","Flight planning system"],["58","EO","Damage and Automated Equipment","Other automated system"],["61","FP","Flight Operations and Crewing","Flight plan completion or change"],["62","FF","Flight Operations and Crewing","Operational requirement such as fuel or load change"],["63","FT","Flight Operations and Crewing","Late flight crew boarding or departure procedure"],["64","FS","Flight Operations and Crewing","Flight deck crew shortage"],["65","FR","Flight Operations and Crewing","Flight deck crew special request"],["66","FL","Flight Operations and Crewing","Late cabin crew boarding or departure procedure"],["67","FC","Flight Operations and Crewing","Cabin crew shortage"],["68","FA","Flight Operations and Crewing","Cabin crew error or special request"],["69","FB","Flight Operations and Crewing","Extraordinary captain security request"],["71","WO","Weather","Weather at departure station"],["72","WT","Weather","Weather at destination station"],["73","WR","Weather","Weather en route or at alternate"],["75","WI","Weather","Aircraft de-icing"],["76","WS","Weather","Snow, ice, water or sand removal at airport"],["77","WG","Weather","Ground handling affected by adverse weather"],["81","AT","ATFM","ATFM restriction due to en-route ATC demand or capacity"],["82","AX","ATFM","En-route ATC staffing or equipment restriction"],["83","AE","ATFM","ATFM restriction at destination airport"],["84","AW","ATFM","Weather at destination"],["85","AS","Airport and Government Authorities","Mandatory security"],["86","AG","Airport and Government Authorities","Immigration, customs or health"],["87","AF","Airport and Government Authorities","Airport facilities or ramp constraints"],["88","AD","Airport and Government Authorities","Restrictions at destination airport"],["89","AM","Airport and Government Authorities","Restrictions at departure airport"],["91","RL","Reactionary","Awaiting load connection from another flight"],["92","RT","Reactionary","Through check-in error"],["93","RA","Reactionary","Late aircraft rotation from previous sector"],["94","RS","Reactionary","Awaiting cabin crew rotation"],["95","RC","Reactionary","Awaiting flight deck or full crew rotation"],["96","RO","Reactionary","Operations control rerouting, diversion or consolidation"],["97","MI","Miscellaneous","Industrial action within own airline"],["98","MO","Miscellaneous","Industrial action outside own airline, excluding ATS"],["99","MX","Miscellaneous","Other reason not covered by another code"]];function renderCodes(){const q=$('codeSearch').value.toLowerCase(),c=$('codeCategory').value;const rows=codes.filter(x=>(!c||x[2]===c)&&x.join(' ').toLowerCase().includes(q));$('codeResults').innerHTML='<table><thead><tr><th>CODE</th><th>LETTER</th><th>CATEGORY</th><th>DESCRIPTION</th></tr></thead><tbody>'+rows.map(x=>'<tr><td><strong>'+x[0]+'</strong></td><td>'+x[1]+'</td><td>'+x[2]+'</td><td>'+x[3]+'</td></tr>').join('')+'</tbody></table>'+(rows.length?'':'<p class="muted">No matching entries.</p>')}$('codeSearch').oninput=renderCodes;$('codeCategory').onchange=renderCodes;renderCodes();
const aircraft=[['A320','Airbus','A320 family','Jet','37.57 m','150–180'],['A20N','Airbus','A320neo','Jet','37.57 m','150–180'],['A321','Airbus','A321','Jet','44.51 m','180–220'],['A21N','Airbus','A321neo','Jet','44.51 m','180–220'],['A319','Airbus','A319','Jet','33.84 m','120–150'],['A333','Airbus','A330-300','Jet','63.69 m','250–290'],['A359','Airbus','A350-900','Jet','66.8 m','300–350'],['B738','Boeing','737-800','Jet','39.5 m','160–189'],['B38M','Boeing','737 MAX 8','Jet','39.52 m','162–189'],['B739','Boeing','737-900','Jet','42.1 m','177–220'],['B772','Boeing','777-200','Jet','63.7 m','300–400'],['B77W','Boeing','777-300ER','Jet','73.9 m','350–400'],['B789','Boeing','787-9','Jet','62.8 m','290–330'],['E190','Embraer','E190','Jet','36.24 m','96–114'],['E195','Embraer','E195','Jet','38.65 m','100–132'],['AT76','ATR','ATR 72-600','Turboprop','27.17 m','68–78'],['DH8D','De Havilland Canada','Dash 8 Q400','Turboprop','32.8 m','68–90']];function renderAircraft(){const q=$('aircraftSearch').value.toLowerCase(),c=$('aircraftClass').value;const rows=aircraft.filter(x=>(!c||x[3]===c)&&x.join(' ').toLowerCase().includes(q));$('aircraftResults').innerHTML='<table><thead><tr><th>ICAO</th><th>MANUFACTURER</th><th>TYPE</th><th>CLASS</th><th>LENGTH</th><th>TYPICAL SEATS</th></tr></thead><tbody>'+rows.map(x=>'<tr>'+x.map((v,i)=>'<td>'+(i===0?'<strong>'+v+'</strong>':v)+'</td>').join('')+'</tr>').join('')+'</tbody></table>'} $('aircraftSearch').oninput=renderAircraft;$('aircraftClass').onchange=renderAircraft;renderAircraft();
function polishGsrText(raw,style){
 let s=raw.replace(/\s+/g,' ').replace(/\s+([,.])/g,'$1').trim();
 const phrases=[
  [/το πλήρωμα καμπίνας καθυστέρησε μέχρι (\d{3,4}Z?) λόγω μεγάλης παραμονής στο έδαφος/giu,'cabin crew boarding delayed until $1 due to extended ground time'],
  [/το πλήρωμα καμπίνας/giu,'cabin crew'],[/πλήρωμα καμπίνας/giu,'cabin crew'],[/το πλήρωμα/giu,'crew'],[/πλήρωμα/giu,'crew'],
  [/καθυστέρηση επιβίβασης/giu,'boarding delay'],[/επιβίβαση/giu,'boarding'],
  [/λόγω μεγάλης παραμονής στο έδαφος/giu,'due to extended ground time'],
  [/μεγάλη παραμονή στο έδαφος/giu,'extended ground time'],
  [/καθυστέρησε μέχρι/giu,'delayed until'],[/καθυστέρηση μέχρι/giu,'delay until'],
  [/μέχρι τις/giu,'until'],[/μέχρι/giu,'until'],[/λόγω/giu,'due to'],
  [/ενημερώθηκε ο κυβερνήτης/giu,'PIC informed'],[/ο κυβερνήτης ενημερώθηκε/giu,'PIC informed'],
  [/ενημερώθηκε ο PIC/giu,'PIC informed'],[/ενημερώθηκε η CLC/giu,'CLC informed'],
  [/ενημερώθηκε ο CLC/giu,'CLC informed'],[/ενημερώθηκε ο TRC/giu,'TRC informed'],
  [/η καμπίνα απελευθερώθηκε/giu,'Cabin Released'],[/απελευθέρωση καμπίνας/giu,'Cabin Released'],
  [/καθαρισμός καμπίνας/giu,'cabin cleaning'],[/ξεκίνησε στις/giu,'commenced at'],[/ολοκληρώθηκε στις/giu,'completed at'],
  [/γρατζουνιές/giu,'scratches'],[/γρατζουνιές στο/giu,'scratches on the'],
  [/φθορές/giu,'damage'],[/ζημιά/giu,'damage'],[/ζημιές/giu,'damage'],
  [/στον εμπρός χώρο φορτίου/giu,'in the FWD cargo compartment'],[/στο μπροστινό χώρο φορτίου/giu,'in the FWD cargo compartment'],
  [/στον πίσω χώρο φορτίου/giu,'in the AFT cargo compartment'],[/στο πίσω χώρο φορτίου/giu,'in the AFT cargo compartment'],
  [/χώρο φορτίου/giu,'cargo compartment'],[/πόρτα φορτίου/giu,'cargo door'],
  [/κλείσιμο θυρών/giu,'door closure'],[/κλείσιμο πόρτας/giu,'door closure'],
  [/σκάλες/giu,'stairs'],[/σκάλα/giu,'stairs'],[/αναμονή λόγω/giu,'held due to'],
  [/αποσκευές μετεπιβίβασης/giu,'transfer baggage'],[/επιπλέον/giu,'additional'],
  [/καθυστερημένη άφιξη/giu,'late arrival'],[/άφιξη/giu,'arrival'],
  [/αναχώρηση/giu,'departure'],[/ολοκληρώθηκε/giu,'completed'],[/ξεκίνησε/giu,'started'],
  [/στις/giu,'at'],[/μετά/giu,'after'],[/πριν/giu,'before'],
  [/δεν λειτουργούσε/giu,'was unserviceable'],[/δεν λειτουργεί/giu,'is unserviceable'],
  [/παρατηρήθηκαν/giu,'were observed'],[/παρατηρήθηκε/giu,'was observed'],
  [/ενημερώθηκε/giu,'informed']
 ];
 for(const [pattern,translation] of phrases)s=s.replace(pattern,translation);
 const exact=[
  [/^cabin crew door close delay$/i,'Cabin crew door closure was delayed.'],
  [/^cabin crew boarding delay to (\d{3,4}Z?) due (.+)$/i,'Cabin crew boarding was delayed until $1 due to $2.'],
  [/^PIC boarding delay to (\d{3,4}Z?) due (.+)$/i,'PIC boarding was delayed until $1 due to $2.']
 ];
 for(const [pattern,out] of exact){if(pattern.test(s)){s=s.replace(pattern,out);break}}
 const terms=[['door close','door closure'],['long ground time','extended ground time'],['push back','pushback'],['pic informed','PIC informed'],['clc informed','CLC informed'],['cabin released','Cabin Released']];
 for(const [a,b] of terms)s=s.replace(new RegExp(a,'gi'),b);
 const acronyms=['PIC','CLC','TRC','LO','CTOT','LMC','DAA','WCHC','WCHR','WCHS','PRM','GPU','AFT','FWD','GSR','eLID','IATA','ICAO'];
 for(const a of acronyms)s=s.replace(new RegExp('\\b'+a+'\\b','gi'),a);
 s=s.charAt(0).toUpperCase()+s.slice(1);
 if(!/[.!?]$/.test(s))s+='.';
 if(style==='formal')s='Operational report: '+s;
 return s;
}
$('generateGsr').onclick=()=>{const facts=$('gsrFacts').value.trim(),flight=$('gsrFlight').value.trim();if(!facts){$('gsrOutput').value='Enter the operational facts first.';return}const remark=polishGsrText(facts,$('gsrStyle').value);$('gsrOutput').value=(flight?flight+' — ':'')+remark;const hasGreek=/[\u0370-\u03FF\u1F00-\u1FFF]/.test(remark);$('gsrOutput').setAttribute('aria-label',hasGreek?'Draft contains untranslated Greek wording; review before use.':'Generated GSR draft');$('gsrStatus').textContent=hasGreek?'Some Greek wording remains untranslated. Please review and edit before copying.':'Draft generated. Verify all facts, times and operational terminology before use.';};
$('copyGsr').onclick=()=>{if($('gsrOutput').value)navigator.clipboard?.writeText($('gsrOutput').value)};$('clearGsr').onclick=()=>{$('gsrFlight').value='';$('gsrFacts').value='';$('gsrOutput').value=''};
