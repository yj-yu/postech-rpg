// Credential-free deployment preflight using the actual POSTECH client URL adapter.
import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import vm from "node:vm";

export async function loadNormalizer(){
 const sandbox={PRPG:{},URL};
 vm.runInNewContext(await readFile(new URL("../multiplayer.js",import.meta.url),"utf8"),sandbox);
 return sandbox.PRPG.netURL;
}
export function endpointURLs(raw,normalize){
 const value=String(raw||"").trim();
 if(!value)return null;
 const normalized=normalize(value);
 if(!normalized)throw Error("invalid public endpoint");
 const ws=new URL(normalized);
 if(ws.protocol!=="wss:"||ws.pathname!=="/ws"||ws.username||ws.password||ws.search||ws.hash)throw Error("public endpoint must use secure /ws");
 const health=new URL(ws);health.protocol="https:";health.pathname="/health";
 return {ws:ws.href,health:health.href};
}
export async function checkEndpoint(raw,{normalize,fetchHealth,upgrade}){
 const urls=endpointURLs(raw,normalize);
 if(!urls)return "not-configured";
 const response=await fetchHealth(urls.health,{redirect:"error",signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("health request failed");
 const data=await response.json();
 if(data?.ok!==true||data.v!==4||typeof data.build!=="string"||!data.build.startsWith("postech-v4-"))throw Error("health is not a POSTECH v4 world");
 await upgrade(urls.ws);
 return "verified";
}
// Verify real upgrade from Pages origin without sending hello/login or reading player data.
async function upgrade(url){
 const {default:WebSocket}=await import("ws");
 return new Promise((resolve,reject)=>{
  const socket=new WebSocket(url,{origin:"https://yj-yu.github.io",handshakeTimeout:10000,followRedirects:false,maxPayload:128*1024});
  let opened=false;
  const timer=setTimeout(()=>{socket.terminate();reject(Error("WebSocket preflight timed out"))},12000);
  socket.on("error",()=>{clearTimeout(timer);reject(Error("WebSocket upgrade failed"))});
  socket.once("unexpected-response",(_req,res)=>{res.destroy();socket.terminate();clearTimeout(timer);reject(Error("WebSocket upgrade rejected"))});
  socket.once("open",()=>{opened=true;socket.close()});
  socket.once("close",()=>{clearTimeout(timer);if(opened)resolve();else reject(Error("WebSocket closed before upgrade"))});
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 try{
  const status=await checkEndpoint(process.env.POSTECH_SERVER,{normalize:await loadNormalizer(),fetchHealth:fetch,upgrade});
  console.log(status==="verified"?"POSTECH v4 public health and WebSocket upgrade verified (no account used)":"POSTECH_SERVER not configured; public multiplayer not verified");
 }catch{
  // Do not print URL, upstream payload, environment or underlying exception.
  console.error("POSTECH public endpoint preflight failed; verify HTTPS/WSS, /health build identity, /ws and allowed origin.");
  process.exitCode=1;
 }
}
