import { CreateMLCEngine, prebuiltAppConfig } from "@mlc-ai/web-llm";
import "./style.css";

const $ = id => document.getElementById(id);
const MODELS = {
 "Qwen2.5-Coder-3B-Instruct-q4f16_1-MLC": {name:"Qwen2.5-Coder 3B",size:"about 2.4 GB"},
 "Qwen2.5-Coder-1.5B-Instruct-q4f16_1-MLC": {name:"Qwen2.5-Coder 1.5B",size:"about 1.6 GB"},
 "Qwen2.5-Coder-0.5B-Instruct-q4f16_1-MLC": {name:"Qwen2.5-Coder 0.5B",size:"about 945 MB"}
};
const SYSTEM = `You are CodeMind AI Studio, an expert offline programming assistant. You help with Python, JavaScript, TypeScript, HTML, CSS, Lua and Roblox Lua, C, C++, Java, Kotlin, Rust, Go, PHP, SQL, shell scripting, Git, algorithms, data structures, APIs, web apps, Android apps, debugging, testing, architecture and security.
Be accurate, practical and explicit. For code, provide complete runnable examples, label code fences with language, mention filenames and setup steps, and explain important decisions. For multi-file projects, separate each file under a clear filename heading. Never claim to have run code or inspected a device. You are offline: warn when an answer depends on recent versions or online documentation. Ask for missing details when essential. Prefer secure defaults and explain risks.`;
const MODES = {
 general:"Answer as a practical senior software engineer.",
 build:"Act as a project architect. First state the file tree, then provide complete contents for each file, setup steps, and testing steps. Keep dependencies minimal.",
 debug:"Debug systematically: identify likely cause, ask for missing logs if needed, propose the smallest fix, then show corrected code and a test.",
 tutor:"Teach step by step. Explain the mental model, give a small example, point out common mistakes, and finish with a practice task.",
 review:"Review for correctness, edge cases, performance, maintainability, accessibility and security. Prioritize issues by severity and show concrete fixes."
};
let engine=null, loading=false, generating=false, history=[];
let files = {};
let activeFile="index.html";
let currentView="chat";
const defaultFiles = {
 "index.html":"<!doctype html>\n<html>\n<head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><title>My Project</title><link rel=\"stylesheet\" href=\"style.css\"></head>\n<body>\n  <main><h1>Hello, CodeMind!</h1><p>Edit this project in your workspace.</p></main>\n  <script src=\"script.js\"></script>\n</body>\n</html>",
 "style.css":"body { font-family: system-ui, sans-serif; margin: 0; padding: 2rem; background: #f4f6fb; color: #182033; }\nmain { max-width: 720px; margin: auto; }",
 "script.js":"console.log('Hello from CodeMind!');"
};
try { history=JSON.parse(localStorage.getItem("cm-history")||"[]"); } catch {}
try { files=JSON.parse(localStorage.getItem("cm-files")||"{}"); } catch {}
if(!Object.keys(files).length) files={...defaultFiles};
const persistFiles=()=>localStorage.setItem("cm-files",JSON.stringify(files));
const persistHistory=()=>{ if($("keepHistory").checked) localStorage.setItem("cm-history",JSON.stringify(history)); else localStorage.removeItem("cm-history"); };
function toast(s){const t=$("toast");t.textContent=s;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),2500);}
function status(s){$("statusText").textContent=s;}
function escapeHTML(s){return s.replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function renderText(s){
 let code=[]; let out=escapeHTML(s).replace(/```([a-zA-Z0-9_+-]*)\n([\s\S]*?)```/g,(_,lang,body)=>{let n=code.length;code.push(`<pre><div class="code-head"><span>${lang||"code"}</span><button class="copy-code" data-n="${n}">Copy</button></div><code>${body.trimEnd()}</code></pre>`);return `%%BLOCK${n}%%`;});
 out=out.replace(/`([^`]+)`/g,'<code class="inline-code">$1</code>').replace(/\*\*(.*?)\*\*/g,"<strong>$1</strong>").replace(/^### (.*)$/gm,"<h4>$1</h4>").replace(/^## (.*)$/gm,"<h3>$1</h3>").replace(/\n/g,"<br>");
 code.forEach((b,i)=>out=out.replace(`%%BLOCK${i}%%`,b));return out;
}
function addMessage(role,content,save=true){
 $("welcome").classList.add("hidden");$("messages").classList.remove("hidden");
 const el=document.createElement("article");el.className=`message ${role}`;
 el.innerHTML=`<div class="avatar">${role==="user"?"Y":"C"}</div><div class="message-body"><div class="message-label">${role==="user"?"YOU":"CODEMIND"}</div><div class="message-content">${renderText(content)}</div></div>`;
 $("messages").append(el);
 el.querySelectorAll(".copy-code").forEach(b=>b.addEventListener("click",()=>{const c=el.querySelectorAll("pre code")[+b.dataset.n]?.textContent||"";navigator.clipboard?.writeText(c).then(()=>toast("Code copied")).catch(()=>toast("Copy unavailable"));}));
 if(save){history.push({role,content});persistHistory();}
 if($("autoScroll").checked)$("chatArea").scrollTop=$("chatArea").scrollHeight;
 return el;
}
function renderChat(){ $("messages").innerHTML=""; $("welcome").classList.toggle("hidden",history.length>0);$("messages").classList.toggle("hidden",history.length===0);history.forEach(m=>addMessage(m.role,m.content,false)); }
function setProgress(t,p){$("progressWrap").classList.remove("hidden");$("progressText").textContent=t;$("progressPct").textContent=Math.round((p||0)*100)+"%";$("progressBar").style.width=Math.round((p||0)*100)+"%";}
async function loadModel(){
 if(loading)return;
 if(!navigator.gpu){$("modelHint").textContent="WebGPU is not available in this browser. Update Chrome for Android and check WebGPU support. This browser build cannot run the local model without WebGPU.";toast("WebGPU unavailable");return;}
 loading=true;$("loadModelBtn").disabled=true;$("loadModelBtn").textContent="Loading…";$("connectionLabel").textContent="Loading local model";
 const id=$("modelSelect").value;
 try{
   engine=await CreateMLCEngine(id,{appConfig:prebuiltAppConfig,initProgressCallback:r=>{setProgress(r.text||"Downloading…",r.progress||0);status(r.text||"Downloading model…");}});
   $("progressWrap").classList.add("hidden");$("connectionLabel").textContent=MODELS[id].name+" · Ready";$("sideModelState").textContent=MODELS[id].name+" ready";
   $("modelHint").textContent="Model loaded. Keep this site installed and avoid clearing Chrome site data. Test airplane mode after setup.";
   $("loadModelBtn").textContent="Loaded ✓";$("modelSelect").disabled=true;status("Local AI ready · prompts stay on this device");toast("Your local coding model is ready.");
 }catch(e){engine=null;$("connectionLabel").textContent="Model load failed";$("sideModelState").textContent="AI not loaded";$("loadModelBtn").textContent="Try again";$("modelHint").textContent="Could not load: "+(e?.message||e)+". Try the 1.5B model, close other apps, and retry while online.";toast("Could not load model");}
 finally{loading=false;$("loadModelBtn").disabled=false;updateComposer();}
}
function updateComposer(){const ok=!!engine&&!loading&&!generating;$("promptInput").disabled=!ok;$("sendBtn").disabled=!ok||!$("promptInput").value.trim();}
async function send(){
 const raw=$("promptInput").value.trim();if(!raw||!engine||generating)return;
 let prompt=raw;
 if($("attachContext").checked&&files[activeFile])prompt+=`\n\n[Open file: ${activeFile}]\n\`\`\`\n${files[activeFile].slice(0,14000)}\n\`\`\``;
 const mode=MODES[$("assistantMode").value]||MODES.general;
 $("promptInput").value="";updateComposer();addMessage("user",raw);
 const msgEl=addMessage("assistant","Thinking…",false),content=msgEl.querySelector(".message-content");
 const chat=[{role:"system",content:SYSTEM+"\n\nCurrent response mode: "+mode}];
 const previous=history.slice(0,-1);
 const recent=$("compactContext").checked?previous.slice(-10):previous;
 chat.push(...recent,{role:"user",content:prompt});
 generating=true;updateComposer();status("Generating locally…");
 try{
  const stream=await engine.chat.completions.create({messages:chat,temperature:0.25,top_p:0.9,max_tokens:1800,stream:true});
  let answer="";content.textContent="";
  for await(const chunk of stream){answer+=chunk.choices?.[0]?.delta?.content||"";content.innerHTML=renderText(answer||"…");if($("autoScroll").checked)$("chatArea").scrollTop=$("chatArea").scrollHeight;}
  history.push({role:"assistant",content:answer});persistHistory();
  msgEl.querySelectorAll(".copy-code").forEach(b=>b.addEventListener("click",()=>{const c=msgEl.querySelectorAll("pre code")[+b.dataset.n]?.textContent||"";navigator.clipboard?.writeText(c).then(()=>toast("Code copied"));}));
  status("Ready · Running locally");
 }catch(e){content.textContent="Generation error: "+(e?.message||e);status("Generation failed");}
 finally{generating=false;updateComposer();}
}
function renderFiles(){
 $("fileList").innerHTML="";
 Object.keys(files).sort().forEach(name=>{const b=document.createElement("button");b.className="file-item"+(name===activeFile?" active":"");b.textContent="▧  "+name;b.onclick=()=>openFile(name);$("fileList").append(b);});
}
function openFile(name){activeFile=name;$("activeFileName").textContent=name;$("codeEditor").value=files[name]||"";$("editorLanguage").textContent=(name.split(".").pop()||"TEXT").toUpperCase();$("previewFrame").classList.add("hidden");$("codeEditor").classList.remove("hidden");renderFiles();}
function saveFile(){if(!activeFile)return;files[activeFile]=$("codeEditor").value;persistFiles();$("saveStatus").textContent="Saved locally";toast("File saved");}
$("codeEditor").addEventListener("input",()=>{$("saveStatus").textContent="Unsaved changes";files[activeFile]=$("codeEditor").value;persistFiles();});
$("codeEditor").addEventListener("keydown",e=>{
 if(e.key==="Tab"){e.preventDefault();const el=e.currentTarget;const a=el.selectionStart,b=el.selectionEnd;el.setRangeText("  ",a,b,"end");files[activeFile]=el.value;persistFiles();}
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="s"){e.preventDefault();saveFile();}
});
$("newFileBtn").onclick=()=>{const n=prompt("New filename (example: app.js):");if(!n)return;if(files[n]){toast("That file already exists");return;}files[n]="";persistFiles();openFile(n);};
$("saveFileBtn").onclick=saveFile;
$("copyFileBtn").onclick=()=>navigator.clipboard?.writeText($("codeEditor").value).then(()=>toast("File copied"));
$("downloadFileBtn").onclick=()=>{const blob=new Blob([files[activeFile]??$("codeEditor").value],{type:"text/plain"});const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=activeFile;a.click();URL.revokeObjectURL(a.href);};
$("importFileBtn").onclick=()=>$("fileInput").click();
$("fileInput").onchange=async e=>{for(const f of e.target.files){files[f.name]=await f.text();}persistFiles();renderFiles();if(e.target.files[0])openFile(e.target.files[0].name);e.target.value="";};
$("previewBtn").onclick=()=>{saveFile();let html=files["index.html"]||$("codeEditor").value;const css=files["style.css"]||"";const js=files["script.js"]||"";
 html=html.replace(/<link[^>]+href=["'](?:\.\/)?style\.css["'][^>]*>/gi,"").replace(/<script[^>]+src=["'](?:\.\/)?script\.js["'][^>]*><\/script>/gi,"");
 const safeJS=js.replace(/<\/script/gi,"<\\/script");
 const styleTag=`<style>${css}</style>`;const scriptTag=`<script>${safeJS}</script>`;
 if(html.includes("</head>"))html=html.replace("</head>",styleTag+"</head>");else html=styleTag+html;
 if(html.includes("</body>"))html=html.replace("</body>",scriptTag+"</body>");else html+=scriptTag;
 $("previewFrame").srcdoc=html;$("previewFrame").classList.remove("hidden");$("codeEditor").classList.add("hidden");};
function switchView(view){
 currentView=view;document.querySelectorAll(".side-link[data-view]").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
 document.querySelectorAll(".view").forEach(v=>v.classList.add("hidden"));$("view-"+view).classList.remove("hidden");$("view-"+view).classList.add("active");
 $("pageTitle").textContent=({chat:"AI Assistant",workspace:"Code workspace",snippets:"Prompt library",knowledge:"Offline handbook"})[view];
 $("modelPanel").classList.toggle("hidden",view!=="chat");$("sidebar").classList.remove("open");
}
const prompts=[
 ["Full-stack starter","Create a beginner-friendly full-stack project. Show the file tree, explain each file, and provide setup and run instructions."],
 ["Explain code","Explain the following code line by line. Then explain the concepts, possible pitfalls, and a simpler alternative."],
 ["Find the bug","Debug this code. Identify the root cause, show the minimal fix, explain why it works, and give a test case."],
 ["Security audit","Review this code for security issues. Prioritize findings by severity and provide safe corrected examples."],
 ["Optimize code","Improve readability and performance without changing behavior. Explain trade-offs and include before/after code."],
 ["Roblox Lua","Write Roblox Luau code. Explain where each Script, LocalScript, ModuleScript, RemoteEvent, and UI element belongs."]
];
$("promptGrid").innerHTML=prompts.map(([title,p])=>`<button class="prompt-card" data-prompt="${escapeHTML(p)}"><b>${title}</b><span>${escapeHTML(p)}</span><small>Use prompt →</small></button>`).join("");
$("promptGrid").querySelectorAll("button").forEach(b=>b.onclick=()=>{switchView("chat");$("promptInput").value=b.dataset.prompt;updateComposer();$("promptInput").focus();});
const handbook=[
 ["HTML","Use semantic elements such as header, main, nav, section, article and footer. Add a viewport meta tag for mobile layouts. Load scripts with defer when they should run after parsing."],
 ["CSS","Use mobile-first media queries, Flexbox for one-dimensional layouts, and Grid for two-dimensional layouts. Prefer rem for scalable spacing and test keyboard focus states."],
 ["JavaScript","Use const by default and let when reassignment is needed. Prefer async/await for asynchronous code. Validate external input and avoid inserting untrusted strings with innerHTML."],
 ["Python","Use virtual environments for project dependencies. Keep reusable code in functions and modules. Catch specific exceptions rather than using a broad except."],
 ["Git","Typical workflow: git status, git add, git commit, git push. Commit small logical changes and never commit passwords, API keys, or private tokens."],
 ["Roblox Luau","Use server Scripts for trusted game logic, LocalScripts for client UI/input, and ModuleScripts for reusable code. Validate all client requests on the server."]
];
$("handbook").innerHTML=handbook.map(([h,t])=>`<article class="handbook-card"><h3>${h}</h3><p>${t}</p></article>`).join("");
$("loadModelBtn").onclick=loadModel;$("sendBtn").onclick=send;$("promptInput").oninput=updateComposer;$("promptInput").onkeydown=e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();send();}};
document.querySelectorAll(".suggestion").forEach(b=>b.onclick=()=>{$("promptInput").value=b.dataset.prompt;updateComposer();});
$("newChat").onclick=()=>{history=[];persistHistory();renderChat();toast("New conversation");};
document.querySelectorAll(".side-link[data-view]").forEach(b=>b.onclick=()=>switchView(b.dataset.view));
$("menuBtn").onclick=()=>$("sidebar").classList.toggle("open");
$("settingsBtn").onclick=()=>$("settingsModal").classList.remove("hidden");$("closeSettings").onclick=()=>$("settingsModal").classList.add("hidden");
$("keepHistory").onchange=persistHistory;
$("clearDataBtn").onclick=()=>{history=[];persistHistory();renderChat();$("settingsModal").classList.add("hidden");toast("Chat history cleared");};
$("exportBtn").onclick=()=>{const txt=history.map(m=>m.role.toUpperCase()+"\n"+m.content).join("\n\n---\n\n");const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([txt],{type:"text/plain"}));a.download="codemind-conversation.txt";a.click();URL.revokeObjectURL(a.href);};
renderChat();renderFiles();openFile(activeFile);
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(console.error));
if(!navigator.onLine)$("modelHint").textContent="Offline: the app shell is available. A model must have been downloaded successfully before going offline.";
window.addEventListener("offline",()=>toast("Offline mode"));window.addEventListener("online",()=>toast("Internet connected"));
updateComposer();