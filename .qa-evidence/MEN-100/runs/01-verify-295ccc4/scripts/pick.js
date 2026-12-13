const fs=require("fs"),vm=require("vm"),path=require("path");const ROOT=process.argv[2];
const {construir}=require(path.join(ROOT,"scripts/generar-indice.js"));
const sb={window:{}};vm.createContext(sb);for(const f of ["tutorials/manifest.js","tutorials/courses.js"])vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),sb);
const isb={window:{}};vm.createContext(isb);vm.runInContext(construir(),isb);const idx=isb.window.MENTORAI_SEARCH;
const courses=sb.window.MENTORAI_COURSES;const lessons=new Set(courses.flatMap(c=>c.modules?c.modules.flatMap(m=>m.lessons??[]):c.lessons??[]));
const arts=sb.window.ACADEMIA_TUTORIALS.filter(t=>!lessons.has(t.slug)&&t.status!=="soon");
const norm=s=>String(s??"").normalize("NFD").replace(/[̀-ͯ]/g,"").toLowerCase();
const words=s=>norm(s).split(/[^a-z0-9ñ]+/).filter(Boolean);
const meta=t=>words(JSON.stringify(t));
for(const w of process.argv.slice(3)){const inBody=arts.filter(t=>words(idx[t.slug]).some(x=>x.startsWith(w))).map(t=>t.slug);const inMeta=arts.filter(t=>meta(t).some(x=>x.startsWith(w))).map(t=>t.slug);console.log(w,"body:",inBody.join(","),"| meta:",inMeta.join(","));}
console.log("MENTORAI_SEARCH" in isb.window, Object.keys(isb.window));
