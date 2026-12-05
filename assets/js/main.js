const $=id=>document.getElementById(id);const pages=[...document.querySelectorAll('.page')];function route(){const id=(location.hash||'#home').slice(1);const page=pages.find(p=>p.id===id)||$('home');pages.forEach(p=>p.classList.toggle('active',p===page));document.querySelectorAll('#nav a').forEach(a=>a.classList.toggle('active',a.dataset.page===id));const target=$(id);if(target&&target!==page){setTimeout(()=>target.scrollIntoView({behavior:'smooth',block:'start'}),0)}else window.scrollTo(0,0);if(id==='weather'){setTimeout(()=>{initWeatherMap();weatherMap?.invalidateSize()},120)}}window.addEventListener('hashchange',route);$('menu').onclick=()=>$('nav').classList.toggle('open');$('year').textContent=new Date().getFullYear();function utc(){const d=new Date();const t=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',hour:'2-digit',minute:'2-digit',second:'2-digit',hourCycle:'h23'}).format(d);$('headerUtc').textContent=t+'Z';$('heroUtc').textContent=t;$('heroDate').textContent=new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',weekday:'long',day:'2-digit',month:'long',year:'numeric'}).format(d)}utc();setInterval(utc,1000);
const weatherStations=[
 ['EGLL','London Heathrow',51.47,-0.4543],['EGKK','London Gatwick',51.1537,-0.1821],['EIDW','Dublin',53.4213,-6.2701],['LFPG','Paris CDG',49.0097,2.5479],['LFPO','Paris Orly',48.7262,2.3652],['EBBR','Brussels',50.9014,4.4844],['EHAM','Amsterdam',52.3105,4.7683],['EDDF','Frankfurt',50.0379,8.5622],['EDDM','Munich',48.3538,11.7861],['EDDH','Hamburg',53.6304,9.9882],['LSZH','Zurich',47.4581,8.5555],['LOWW','Vienna',48.1103,16.5697],['LKPR','Prague',50.1008,14.26],['EPWA','Warsaw',52.1657,20.9671],['EKCH','Copenhagen',55.6181,12.656],['ENGM','Oslo',60.1939,11.1004],['ESSA','Stockholm',59.6519,17.9186],['EFHK','Helsinki',60.3172,24.9633],['LEMD','Madrid',40.4983,-3.5676],['LEBL','Barcelona',41.2974,2.0833],['LPPT','Lisbon',38.7742,-9.1342],['LIRF','Rome Fiumicino',41.8003,12.2389],['LIMC','Milan Malpensa',45.6306,8.7281],['LGAV','Athens',37.9364,23.9445],['LGSA','Chania',35.5317,24.1497],['LCLK','Larnaca',34.8751,33.6249],['LTBA','Istanbul',40.9769,28.8146],['LTFM','Istanbul Airport',41.2753,28.7519],['LPPR','Porto',41.2481,-8.6814],['LROP','Bucharest',44.5711,26.085]
];
let weatherMap=null,weatherMarkers=[],windMarkers=[],radarLayer=null,satelliteLayer=null,streetLayer=null,weatherData=[],weatherMapLayer='wind',radarFrames=[];
let gridWeather=[],gridPoints=[],weatherCanvas=null,weatherCtx=null;
function buildWeatherGrid(){
 // A 4-degree grid keeps the public forecast request small and reliable; values are interpolated between points.
 gridPoints=[];for(let lat=28;lat<=64;lat+=4)for(let lon=-12;lon<=36;lon+=4)gridPoints.push([lat,lon]);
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
 const fy=(lat-28)/4,fx=(lon+12)/4,y0=Math.floor(fy),x0=Math.floor(fx),y1=y0+1,x1=x0+1;
 if(y0<0||x0<0||y1>8||x1>12)return null;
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
 const cacheKey='aerodesk-weather-grid-v2',cacheMaxAge=30*60*1000;
 const status=$('mapStatus');
 try{
  // Reuse a recent successful grid so each visit does not hit the public API again.
  try{
   const cached=JSON.parse(localStorage.getItem(cacheKey)||'null');
   if(cached&&Date.now()-cached.savedAt<cacheMaxAge&&Array.isArray(cached.data)&&cached.data.length===gridPoints.length){
    gridWeather=cached.data;ensureWeatherCanvas();resizeWeatherCanvas();drawWeatherField();
    if(weatherMapLayer==='wind')startWindAnimation();
    if(status)status.textContent='Weather graphics loaded · cached forecast · refreshes every 30 min';
    return;
   }
  }catch(_){}
  const vars='temperature_2m,cloud_cover,precipitation,wind_speed_10m,wind_direction_10m';
  const batches=[];for(let i=0;i<gridPoints.length;i+=25)batches.push(gridPoints.slice(i,i+25));
  const collected=[];
  for(let bi=0;bi<batches.length;bi++){
   const batch=batches[bi],lat=batch.map(p=>p[0]).join(','),lon=batch.map(p=>p[1]).join(',');
   const url='https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&hourly='+vars+'&forecast_days=1&timezone=UTC&wind_speed_unit=kn';
   let response=null,lastError=null;
   for(let attempt=0;attempt<4;attempt++){
    try{
     response=await fetch(url);
     if(response.ok)break;
     lastError=new Error('Forecast service HTTP '+response.status);
     if(response.status!==429&&response.status<500)break;
    }catch(err){lastError=err;}
    await new Promise(resolve=>setTimeout(resolve,[1500,3500,7000,12000][attempt]));
   }
   if(!response||!response.ok)throw lastError||new Error('Forecast request failed');
   const payload=await response.json(),items=Array.isArray(payload)?payload:[payload];
   if(items.length!==batch.length)throw new Error('Forecast grid returned '+items.length+' of '+batch.length+' requested points');
   collected.push(...items);
   if(bi<batches.length-1)await new Promise(resolve=>setTimeout(resolve,900));
  }
  gridWeather=collected.map((d,i)=>({lat:gridPoints[i][0],lon:gridPoints[i][1],values:d.hourly||{}}));
  try{localStorage.setItem(cacheKey,JSON.stringify({savedAt:Date.now(),data:gridWeather}));}catch(_){}
  ensureWeatherCanvas();resizeWeatherCanvas();drawWeatherField();
  if(weatherMapLayer==='wind')startWindAnimation();
  if(status)status.textContent='Weather graphics loaded · '+gridWeather.length+' forecast grid points · Open-Meteo';
 }catch(e){
  // Keep the map usable and retry automatically on the next visit instead of blanking the canvas.
  gridWeather=[];if(status)status.textContent='Weather graphics unavailable right now ('+(e?.message||'forecast service error')+'). Please retry shortly.';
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


const notamSnapshotUpdated='2026-12-05T00:34:00Z';
const notamAirports=[{"icao":"LGSA","iata":"CHQ","name":"Chania International Airport","country":"Greece","active":12,"url":"https://notac.aero/airports/LGSA/notams/"},{"icao":"LGIR","iata":"HER","name":"Heraklion International Airport","country":"Greece","active":6,"url":"https://notac.aero/airports/LGIR/notams/"},{"icao":"LGAV","iata":"ATH","name":"Athens International Airport","country":"Greece","active":29,"url":"https://notac.aero/airports/LGAV/notams/"},{"icao":"LCLK","iata":"LCA","name":"Larnaca International Airport","country":"Cyprus","active":16,"url":"https://notac.aero/airports/LCLK/notams/"},{"icao":"EGLL","iata":"LHR","name":"London Heathrow Airport","country":"United Kingdom","active":24,"url":"https://notac.aero/airports/EGLL/notams/"},{"icao":"EDDF","iata":"FRA","name":"Frankfurt Main Airport","country":"Germany","active":22,"url":"https://notac.aero/airports/EDDF/notams/"},{"icao":"EDDM","iata":"MUC","name":"Munich Airport","country":"Germany","active":12,"url":"https://notac.aero/airports/EDDM/notams/"},{"icao":"EDDG","iata":"FMO","name":"Münster Osnabrück Airport","country":"Germany","active":6,"url":"https://notac.aero/airports/EDDG/notams/"},{"icao":"EHAM","iata":"AMS","name":"Amsterdam Schiphol Airport","country":"Netherlands","active":46,"url":"https://notac.aero/airports/EHAM/notams/"},{"icao":"EHRD","iata":"RTM","name":"Rotterdam The Hague Airport","country":"Netherlands","active":4,"url":"https://notac.aero/airports/EHRD/notams/"},{"icao":"EHEH","iata":"EIN","name":"Eindhoven Airport","country":"Netherlands","active":14,"url":"https://notac.aero/airports/EHEH/notams/"},{"icao":"LIRF","iata":"FCO","name":"Rome Fiumicino Airport","country":"Italy","active":27,"url":"https://notac.aero/airports/LIRF/notams/"},{"icao":"LFSB","iata":"BSL","name":"EuroAirport Basel–Mulhouse–Freiburg","country":"France","active":24,"url":"https://notac.aero/airports/LFSB/notams/"},{"icao":"LIPO","iata":"VBS","name":"Brescia Gabriele d’Annunzio Airport","country":"Italy","active":3,"url":"https://notac.aero/airports/LIPO/notams/"},{"icao":"EPWA","iata":"WAW","name":"Warsaw Chopin Airport","country":"Poland","active":15,"url":"https://notac.aero/airports/EPWA/notams/"},{"icao":"LPPT","iata":"LIS","name":"Lisbon Humberto Delgado Airport","country":"Portugal","active":51,"url":"https://notac.aero/airports/LPPT/notams/"},{"icao":"LEMD","iata":"MAD","name":"Madrid–Barajas Airport","country":"Spain","active":25,"url":"https://notac.aero/airports/LEMD/notams/"},{"icao":"LTFM","iata":"IST","name":"Istanbul Airport","country":"Türkiye","active":24,"url":"https://notac.aero/airports/LTFM/notams/"}];
const notamRecords=[{"icao":"LGSA","number":"A3935/26","category":"Airspace","text":"ATS is provided on both VHF and UHF frequencies, without coupling between them.","from":"24 Oct 10:20","until":"24 Jan 2027 13:00"},{"icao":"LGSA","number":"A4118/26","category":"Taxiway","text":"Taxiway J is closed for work in progress.","from":"10 Nov 06:00","until":"16 Dec 20:00"},{"icao":"LGSA","number":"A3936/26","category":"Navaid","text":"The VOR part of a navigation beacon is unserviceable.","from":"24 Oct 12:34","until":"24 Jan 2027 23:59"},{"icao":"LGSA","number":"A3471/26","category":"Navaid","text":"The Chania radio beacon on 409 kHz is unserviceable.","from":"20 Sep 06:03","until":"23 Dec 23:59"},{"icao":"LGSA","number":"A3905/26","category":"Runway","text":"Intersection take-offs are temporarily suspended.","from":"21 Oct 06:25","until":"21 Jan 2027 13:00"},{"icao":"LGSA","number":"A4343/26","category":"Lighting","text":"Approach slope lights for runway 29L are out of service.","from":"23 Nov 09:00","until":"23 Dec 13:00"},{"icao":"LGSA","number":"A3816/26","category":"Aerodrome","text":"Aerodrome chart information is being updated.","from":"26 Nov 00:00","until":"9 Dec 23:59"},{"icao":"LGSA","number":"A4035/26","category":"Aerodrome","text":"Information and location signs are missing across the airport movement area.","from":"2 Nov 05:45","until":"2 Feb 2027 13:00"},{"icao":"LGSA","number":"L0017/26","category":"Military apron","text":"Arriving aircraft using the navy apron must follow designated entry and exit taxiways.","from":"1 Nov 16:36","until":"28 Jan 2027 18:30"},{"icao":"LGSA","number":"A3939/26","category":"Aerodrome","text":"Civilian apron operating hours are changing.","from":"25 Oct 00:00","until":"24 Jan 2027 23:59"},{"icao":"LGSA","number":"A3971/26","category":"Apron","text":"Propeller aircraft must follow marshaller and follow-me guidance at parking stands.","from":"9 Nov 04:00","until":"9 Feb 2027 23:59"},{"icao":"LGIR","number":"A4200/26","category":"Runway","text":"Runway 09/27 operations are suspended in strong crosswinds or low visibility.","from":"12 Nov 14:20","until":"Permanent"},{"icao":"LGIR","number":"A4019/26","category":"Runway","text":"Intersection take-offs on runways 09 and 27 are suspended.","from":"30 Oct 13:05","until":"31 Jan 2027 21:59"},{"icao":"LGIR","number":"A4201/26","category":"Taxiway","text":"Taxiway D is restricted under specified wind and runway-condition limits.","from":"12 Nov 14:25","until":"Permanent"},{"icao":"LGIR","number":"A4106/26","category":"Lighting","text":"The aerodrome beacon is unserviceable.","from":"4 Nov 14:17","until":"4 Feb 2027 21:59"},{"icao":"LGIR","number":"A4252/26","category":"Facilities","text":"Follow-me car guidance is available only on request.","from":"16 Nov 13:00","until":"15 Mar 2027 21:59"},{"icao":"LGAV","number":"A4256/26","category":"Runway","text":"Runway 03L/21R is closed for asphalt renewal and lighting upgrade work.","from":"16 Nov 15:09","until":"18 Dec 21:59"},{"icao":"LGAV","number":"A3500/26","category":"Runway","text":"Non-emergency diversions and ferry flights must be coordinated in advance due to runway work.","from":"23 Sep 00:00","until":"31 Dec 23:59"},{"icao":"LGAV","number":"A3317/26","category":"Airspace","text":"Helicopter flights to and from a marina helipad are suspended.","from":"10 Sep 10:17","until":"10 Dec 21:00"},{"icao":"LGAV","number":"A4431/26","category":"Navaid","text":"The distance-measuring part of the KEA radio beacon is unserviceable.","from":"1 Dec 09:06","until":"11 Dec 12:00"},{"icao":"LGAV","number":"A4172/26","category":"ILS","text":"Category II ILS for runway 03L is unserviceable.","from":"11 Nov 09:18","until":"23 Feb 2027 21:59"},{"icao":"LGAV","number":"A4171/26","category":"ILS","text":"Category II ILS for runway 21R is unserviceable.","from":"11 Nov 09:11","until":"23 Feb 2027 21:59"},{"icao":"LCLK","number":"A0910/26","category":"Runway","text":"Runway 04/22 is closed.","from":"17 Nov 21:50","until":"6 Dec 03:25"},{"icao":"LCLK","number":"A1308/26","category":"Taxiway","text":"Three taxiways are closed for work in progress.","from":"18 Nov 15:00","until":"17 Feb 2027 15:00"},{"icao":"LCLK","number":"V1060/26","category":"Procedure","text":"The runway 04 instrument approach procedure has amended minimum altitudes and visibilities.","from":"27 Nov 20:32","until":"12 Jan 2027 23:59"},{"icao":"LCLK","number":"A1374/26","category":"Procedure","text":"Obstacle clearance altitudes and heights for the runway 04 satellite-based approach are raised.","from":"27 Nov 12:18","until":"8 Jan 2027 15:00"},{"icao":"LCLK","number":"A1133/26","category":"Procedure","text":"Approach minima for runway 22 have been raised.","from":"14 Oct 12:23","until":"14 Jan 2027 23:59"},{"icao":"LCLK","number":"A1307/26","category":"Apron","text":"Aircraft stands 41 to 47 are closed.","from":"18 Nov 15:00","until":"17 Feb 2027 15:00"},{"icao":"LCLK","number":"A1387/26","category":"Lighting","text":"Stop-bar lights on taxiway H are unserviceable.","from":"2 Dec 19:12","until":"7 Dec 15:00"},{"icao":"LCLK","number":"A1224/26","category":"Warning","text":"Laser lights are being directed at aircraft, mainly on final approach.","from":"2 Nov 08:18","until":"1 Feb 2027 23:59"},{"icao":"EGLL","number":"A4637/26","category":"Runway","text":"A mandatory information sign for runway 27R has been removed because of work in progress.","from":"17 Nov 17:32","until":"31 Dec 23:50"},{"icao":"EGLL","number":"A3967/26","category":"Navaid","text":"The London VOR radio beacon may give fluctuating bearings because of a crane nearby.","from":"1 Dec 21:30","until":"14 Dec 05:30"},{"icao":"EGLL","number":"A4791/26","category":"Navaid","text":"The Burnham radio beacon is unserviceable.","from":"30 Nov 09:30","until":"28 Feb 2027 09:30"},{"icao":"EGLL","number":"A4164/26","category":"Taxiway","text":"Taxiway Link 35 is closed.","from":"28 Oct 23:50","until":"15 Jan 2027 23:50"},{"icao":"EGLL","number":"A4069/26","category":"Taxiway","text":"Runway 09L/27R entry and exit points at taxiways AB11 and A11 are closed.","from":"14 Oct 08:23","until":"16 Dec 23:50"},{"icao":"EGLL","number":"A3781/26","category":"Taxiway","text":"Taxiway A North is closed between taxiways C and E.","from":"30 Sep 23:50","until":"16 Dec 23:50"},{"icao":"EGLL","number":"A4095/26","category":"Obstacle","text":"A lit crane is operating near the aerodrome, with height limits.","from":"1 Dec 22:30","until":"31 Jan 2027 04:30"},{"icao":"EGLL","number":"A4548/26","category":"Warning","text":"A searchlight display is taking place at the Gtech Stadium, Brentford.","from":"30 Nov 17:00","until":"5 Dec 20:30"},{"icao":"EDDF","number":"A6181/26","category":"Runway","text":"Runway 07L/25R is closed.","from":"1 Dec 22:00","until":"5 Dec 03:45"},{"icao":"EDDF","number":"A6179/26","category":"Runway","text":"Runway 07R/25L is closed.","from":"1 Dec 22:00","until":"5 Dec 06:00"},{"icao":"EDDF","number":"A6180/26","category":"Runway","text":"Runway 18 is closed.","from":"1 Dec 22:00","until":"5 Dec 04:00"},{"icao":"EDDM","number":"A6227/25","category":"ILS","text":"The ILS for runway 08L has reduced localizer coverage.","from":"19 Nov 2025 08:15","until":"Permanent"},{"icao":"EDDM","number":"V1014/26","category":"Procedure","text":"Instrument approach minima for runway 08L have been amended.","from":"18 Nov 23:00","until":"12 Feb 2027 23:59"},{"icao":"EDDM","number":"V1015/26","category":"Procedure","text":"Instrument approach minima for runway 08R have been amended.","from":"18 Nov 23:00","until":"12 Feb 2027 23:59"},{"icao":"EDDM","number":"A5847/26","category":"Procedure","text":"Obstacle clearance altitudes for satellite-based approaches are raised at all four runway ends.","from":"12 Nov 06:40","until":"12 Feb 2027 23:59"},{"icao":"EDDM","number":"A6222/26","category":"Fuel & services","text":"Message boards for de-icing aircraft are not available.","from":"4 Dec 07:22","until":"8 Dec 13:00"},{"icao":"EDDG","number":"A5843/26","category":"Procedure","text":"Obstacle clearance altitudes for satellite-based approaches are raised.","from":"12 Nov 06:27","until":"12 Feb 2027 23:59"},{"icao":"EDDG","number":"A6016/26","category":"Apron","text":"Aircraft stand 25 is closed.","from":"22 Nov 05:48","until":"13 Dec 15:00"},{"icao":"EDDG","number":"A6109/26","category":"Rescue & fire","text":"Firefighting and rescue cover is reduced to a lower category at certain times.","from":"1 Dec 23:01","until":"1 Jan 2027 02:59"},{"icao":"EDDG","number":"A6112/26","category":"Rescue & fire","text":"Full-category firefighting and rescue cover is available only on request.","from":"1 Dec 23:01","until":"1 Jan 2027 02:59"},{"icao":"EHAM","number":"A2978/26","category":"Runway","text":"Runway 04/22 is scheduled to close.","from":"7 Dec 22:00","until":"18 Dec 05:00"},{"icao":"EHAM","number":"A3008/26","category":"Runway","text":"NOTAMC: runway 06/24 has resumed normal operation.","from":"3 Dec 02:06","until":"6 Dec 02:06"},{"icao":"EHAM","number":"A2498/26","category":"Runway","text":"A bump may be experienced when crossing runway 09/27 during take-off on runway 18L.","from":"16 Oct 13:00","until":"16 Jan 2027 13:00"},{"icao":"EHRD","number":"A2100/26","category":"Bird hazard","text":"Increased bird activity on and around the aerodrome.","from":"8 Sep 09:28","until":"8 Dec 23:00"},{"icao":"EHRD","number":"A3024/26","category":"Obstacle","text":"A crane is erected near the aerodrome.","from":"4 Dec 06:47","until":"21 Dec 14:00"},{"icao":"EHEH","number":"Z0038/26","category":"Taxiway","text":"Taxiway Uniform is closed.","from":"27 Nov 09:00","until":"8 Dec 18:00"},{"icao":"EHEH","number":"A2658/26","category":"ATC & comms","text":"Aircraft with ADS-B must set their transponders in a specified way on the ground.","from":"3 Nov 13:29","until":"3 Feb 2027 11:00"},{"icao":"LIRF","number":"A5865/26","category":"Runway","text":"Runway 07/25 is closed but can be made available on request.","from":"2 Nov 09:41","until":"8 Dec 17:00"},{"icao":"LIRF","number":"A5664/26","category":"Runway","text":"A take-off intersection on runway 16L is not available.","from":"22 Oct 10:04","until":"19 Jan 2027 22:00"},{"icao":"LIRF","number":"A6546/26","category":"Navaid","text":"The distance-measuring equipment for runway 34L is unserviceable.","from":"3 Dec 17:53","until":"18 Dec 23:59"},{"icao":"LIRF","number":"A4016/26","category":"Navaid","text":"The LAT VOR radio beacon and distance-measuring equipment have coverage limitations.","from":"4 Aug 14:16","until":"Permanent"},{"icao":"LFSB","number":"A7906/26","category":"Runway","text":"Runway 25 is closed, though taxiing is authorised.","from":"30 Nov 06:00","until":"11 Dec 17:00"},{"icao":"LFSB","number":"A7468/26","category":"Runway","text":"Runway 07 is closed, though taxiing is permitted.","from":"9 Nov 13:34","until":"31 Dec 23:59"},{"icao":"LFSB","number":"A8033/26","category":"Runway","text":"Runway 15/33 is scheduled to close.","from":"7 Dec 23:00","until":"12 Dec 04:00"},{"icao":"LIPO","number":"B6660/26","category":"Navaid","text":"The remote status indicator for the Villafranca navigation beacon is unavailable.","from":"26 Oct 19:00","until":"20 Jan 2027 06:30"},{"icao":"EPWA","number":"A3148/26","category":"Airspace","text":"A temporary reserved area is established near Warszawa.","from":"3 Nov 00:00","until":"20 Jan 2027 23:59"},{"icao":"LPPT","number":"A6869/26","category":"Airspace","text":"A visual-flight route in the terminal control area is closed.","from":"27 Nov 13:32","until":"31 Dec 2027 23:59"},{"icao":"LPPT","number":"A6379/26","category":"Airspace","text":"The minimum sector vectoring altitude for one sector has changed.","from":"6 Nov 10:27","until":"Permanent"},{"icao":"LPPT","number":"A6999/26","category":"ILS","text":"The middle marker of the runway 02 ILS has been withdrawn.","from":"4 Dec 14:22","until":"Permanent"},{"icao":"LPPT","number":"A6941/26","category":"ILS","text":"The ILS for runway 20 is downgraded to Category II.","from":"2 Dec 10:11","until":"2 Jan 2027 23:59"},{"icao":"LPPT","number":"A6795/26","category":"Taxiway","text":"Taxiways T2 and Y are closed for work in progress.","from":"26 Nov 00:00","until":"31 Dec 23:59"},{"icao":"LPPT","number":"A7001/26","category":"Procedure","text":"The missed approach point on the runway 02 localizer approach has changed.","from":"4 Dec 14:31","until":"Permanent"},{"icao":"LPPT","number":"A7000/26","category":"Procedure","text":"The middle marker on the runway 02 ILS approach has changed.","from":"4 Dec 14:25","until":"Permanent"},{"icao":"LEMD","number":"A7270/26","category":"Runway","text":"Runway 32R and 32L approach lights are replaced with LED lights.","from":"26 Nov 00:00","until":"9 Dec 23:59"},{"icao":"LEMD","number":"A8257/26","category":"Taxiway","text":"Two taxiways are closed and used as aircraft parking positions.","from":"24 Nov 01:04","until":"17 Dec 23:59"},{"icao":"LEMD","number":"A8422/26","category":"Procedure","text":"The ILS approach chart for runway 32L is not available.","from":"30 Nov 07:05","until":"15 Dec 15:00"},{"icao":"LEMD","number":"A6871/26","category":"Procedure","text":"The VOR approach to runway 18R is not available.","from":"1 Oct 06:58","until":"Permanent"},{"icao":"LTFM","number":"B4335/26","category":"Runway","text":"Runway 17R/35L is closed to landing traffic.","from":"28 Oct 13:03","until":"29 Jan 2027 14:00"},{"icao":"LTFM","number":"B4334/26","category":"Runway","text":"Runway 16L/34R is closed to landing traffic because of construction.","from":"28 Oct 12:58","until":"29 Jan 2027 14:00"},{"icao":"LTFM","number":"B4973/26","category":"Taxiway","text":"Taxiway G is closed between taxiways N3 and G8A.","from":"3 Dec 13:14","until":"7 Dec 14:00"},{"icao":"LTFM","number":"B4778/26","category":"Taxiway","text":"Taxiway N2 is closed to traffic between taxiways T11 and G.","from":"23 Nov 10:53","until":"7 Dec 14:00"},{"icao":"LTFM","number":"B4777/26","category":"Taxiway","text":"Taxiway G10 is closed to traffic for maintenance.","from":"23 Nov 10:52","until":"7 Dec 14:00"},{"icao":"LTFM","number":"B3746/26","category":"Taxiway","text":"Taxiways T1 and T12 are closed.","from":"18 Sep 15:30","until":"18 Dec 15:30"},{"icao":"LTFM","number":"B3747/26","category":"Apron","text":"Parking positions 501 to 505 are closed for construction.","from":"18 Sep 15:30","until":"18 Dec 15:30"},{"icao":"LTFM","number":"B4653/26","category":"Bird hazard","text":"Bird activity is reported on all runways and approach surfaces.","from":"15 Nov 15:22","until":"15 Feb 2027 14:00"}];
function renderNotams(){
 const q=($('notamQuery')?.value||'').trim().toLowerCase();
 const filtered=notamRecords.filter(n=>{const a=notamAirports.find(x=>x.icao===n.icao);return !q||[n.icao,n.number,n.category,n.text,a?.name,a?.iata,a?.country].join(' ').toLowerCase().includes(q)});
 $('notamTotal').textContent=notamRecords.length;
 $('notamAirportTotal').textContent=notamAirports.length;
 $('notamUpdated').textContent=new Date(notamSnapshotUpdated).toISOString().replace('T',' ').slice(0,16)+'Z';
 $('notamResult').innerHTML=filtered.length?filtered.map(n=>{const a=notamAirports.find(x=>x.icao===n.icao);return '<article class="notam-card"><div class="notam-card-top"><div><strong>'+n.number+'</strong><span class="notam-airport">'+n.icao+' · '+a.name+'</span></div><span class="notam-status">ACTIVE IN SOURCE</span></div><div class="notam-category">'+n.category+'</div><p>'+escapeHtml(n.text)+'</p><div class="notam-dates"><span>From: '+n.from+' UTC</span><span>Until: '+n.until+' UTC</span></div><a href="'+a.url+'" target="_blank" rel="noopener">View airport source ↗</a></article>'}).join(''):'<div class="empty-state">No collected notices match that search.</div>';
}
$('notamSearch').onclick=renderNotams;
$('notamClear').onclick=()=>{$('notamQuery').value='';$('notamValidity').value='all';renderNotams()};
$('notamQuery').addEventListener('keydown',e=>{if(e.key==='Enter')renderNotams()});
$('notamAirportLinks').innerHTML=notamAirports.map(a=>'<a href="'+a.url+'" target="_blank" rel="noopener"><strong>'+a.icao+'</strong><span>'+a.name+' · '+a.country+'</span><b>'+a.active+' active in source ↗</b></a>').join('');
renderNotams();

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
