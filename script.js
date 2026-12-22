const $ = (id) => document.getElementById(id);
const state = { unit: "c", place: "Port Harcourt", latitude: 4.8156, longitude: 7.0498, data: null };
const weatherTypes = {
  0:["Clear sky","☀"],1:["Mainly clear","🌤"],2:["Partly cloudy","⛅"],3:["Overcast","☁"],
  45:["Fog","🌫"],48:["Rime fog","🌫"],51:["Light drizzle","🌦"],53:["Drizzle","🌦"],55:["Heavy drizzle","🌧"],
  56:["Freezing drizzle","🌧"],57:["Freezing drizzle","🌧"],61:["Light rain","🌦"],63:["Rain","🌧"],65:["Heavy rain","🌧"],
  66:["Freezing rain","🌧"],67:["Freezing rain","🌧"],71:["Light snow","🌨"],73:["Snow","🌨"],75:["Heavy snow","❄"],
  77:["Snow grains","🌨"],80:["Rain showers","🌦"],81:["Rain showers","🌧"],82:["Heavy showers","⛈"],
  85:["Snow showers","🌨"],86:["Heavy snow showers","❄"],95:["Thunderstorm","⛈"],96:["Thunderstorm","⛈"],99:["Thunderstorm","⛈"]
};
function weatherInfo(code){return weatherTypes[code]||["Variable conditions","🌤"]}
function temp(c){return Math.round(state.unit==="c"?c:c*9/5+32)}
function unitLabel(){return state.unit==="c"?"°C":"°F"}
function dateLabel(value,options){return new Intl.DateTimeFormat(undefined,{timeZone:state.data?.timezone||"auto",...options}).format(new Date(value))}
function setStatus(message,error=false){$("status").textContent=message;$("status").classList.toggle("error",error)}
async function findCity(name){
  const url=new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.search=new URLSearchParams({name,count:"1",language:"en",format:"json"});
  const response=await fetch(url);if(!response.ok)throw new Error("City search is unavailable right now.");
  const result=await response.json();if(!result.results?.length)throw new Error("I couldn't find that city. Check the spelling and try again.");
  const city=result.results[0];state.latitude=city.latitude;state.longitude=city.longitude;
  state.place=[city.name,city.admin1,city.country].filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join(", ");
}
async function loadWeather(){
  setStatus("Updating live weather…");
  try{
    const url=new URL("https://api.open-meteo.com/v1/forecast");
    url.search=new URLSearchParams({
      latitude:state.latitude,longitude:state.longitude,timezone:"auto",
      current:"temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m",
      hourly:"temperature_2m,precipitation_probability,weather_code",
      daily:"weather_code,temperature_2m_max,temperature_2m_min,uv_index_max,precipitation_probability_max",
      forecast_days:"7"
    });
    const response=await fetch(url);if(!response.ok)throw new Error("Weather service couldn't be reached. Please try again.");
    state.data=await response.json();render();setStatus("Live conditions · refreshed just now");
    $("updatedAt").textContent="Updated "+dateLabel(new Date(),{hour:"numeric",minute:"2-digit"});
  }catch(error){setStatus(error.message||"Something went wrong. Please try again.",true)}
}
function render(){
  const d=state.data,c=d.current,info=weatherInfo(c.weather_code),todayMax=d.daily.temperature_2m_max[0],todayMin=d.daily.temperature_2m_min[0];
  $("placeName").textContent=state.place;$("localDate").textContent=dateLabel(c.time,{weekday:"long",month:"long",day:"numeric",hour:"numeric",minute:"2-digit"});
  $("mainIcon").textContent=info[1];$("temperature").textContent=temp(c.temperature_2m)+unitLabel();$("condition").textContent=info[0];
  $("highLow").textContent=`H: ${temp(todayMax)}°  L: ${temp(todayMin)}°`;$("feelsLike").textContent=temp(c.apparent_temperature)+unitLabel();
  $("humidity").textContent=c.relative_humidity_2m+"%";$("wind").textContent=Math.round(c.wind_speed_10m)+" km/h";
  $("rain").textContent=(d.daily.precipitation_probability_max[0]??0)+"%";$("uv").textContent=d.daily.uv_index_max[0]?.toFixed(1)??"—";
  $("sunSummary").textContent=c.is_day?"Daytime conditions":"Night-time conditions";
  renderHourly(d);renderDaily(d);
}
function renderHourly(d){
  const now=new Date(d.current.time);let start=d.hourly.time.findIndex(t=>new Date(t)>=now);if(start<0)start=0;
  $("hourlyList").innerHTML=d.hourly.time.slice(start,start+24).map((time,i)=>{
    const index=start+i,info=weatherInfo(d.hourly.weather_code[index]),label=i===0?"Now":dateLabel(time,{hour:"numeric"});
    return `<div class="hour"><time>${label}</time><div class="mini-icon" aria-label="${info[0]}">${info[1]}</div><strong>${temp(d.hourly.temperature_2m[index])}°</strong><small>☂ ${d.hourly.precipitation_probability[index]??0}%</small></div>`;
  }).join("");
}
function renderDaily(d){
  $("dailyList").innerHTML=d.daily.time.map((day,i)=>{
    const info=weatherInfo(d.daily.weather_code[i]),name=i===0?"Today":dateLabel(day,{weekday:"long"});
    return `<div class="day"><span class="day-name">${name}</span><span class="day-icon" title="${info[0]}">${info[1]}</span><span class="day-desc">${info[0]}</span><span class="day-temps">${temp(d.daily.temperature_2m_max[i])}° <span>${temp(d.daily.temperature_2m_min[i])}°</span></span></div>`;
  }).join("");
}
$("searchForm").addEventListener("submit",async event=>{
  event.preventDefault();const query=$("cityInput").value.trim();if(!query)return;
  setStatus("Finding "+query+"…");
  try{await findCity(query);await loadWeather()}catch(error){setStatus(error.message,true)}
});
$("unitToggle").addEventListener("click",()=>{
  state.unit=state.unit==="c"?"f":"c";
  document.querySelectorAll("[data-unit]").forEach(el=>el.classList.toggle("active",el.dataset.unit===state.unit));
  if(state.data)render();
});
$("locateBtn").addEventListener("click",()=>{
  if(!navigator.geolocation){setStatus("Location is not supported by this browser.",true);return}
  setStatus("Waiting for location permission…");
  navigator.geolocation.getCurrentPosition(async position=>{
    state.latitude=position.coords.latitude;state.longitude=position.coords.longitude;state.place="Your location";$("cityInput").value="";
    await loadWeather();
  },()=>setStatus("Location wasn't shared. You can search for a city instead.",true),{enableHighAccuracy:false,timeout:10000});
});
loadWeather();