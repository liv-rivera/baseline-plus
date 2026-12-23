import http from 'node:http';
const user={id:'u1',name:'Sample Person',email:'sample@example.com',emailVerified:true,createdAt:'2026-01-01T00:00:00Z',updatedAt:'2026-01-01T00:00:00Z'};
const session={id:'s1',token:'t1',userId:'u1',expiresAt:'2030-01-01T00:00:00Z',createdAt:'2026-01-01T00:00:00Z',updatedAt:'2026-01-01T00:00:00Z'};
const days={};let rev=0;
http.createServer((q,r)=>{let b='';q.on('data',c=>b+=c);q.on('end',()=>{
 const u=new URL(q.url,'http://x');const p=u.pathname;console.log(new Date().toString(),q.method,q.url,b);
 const send=(o,s=200,h={})=>{r.writeHead(s,{'content-type':'application/json',...h});r.end(JSON.stringify(o));};
 const date=u.searchParams.get('date');
 if(p.endsWith('/sign-in/email'))return send({redirect:false,token:'t1',user},200,{'set-cookie':'better-auth.session_token=t1; Path=/; Max-Age=99999999; HttpOnly'});
 if(p.endsWith('/get-session'))return send(/session_token/.test(q.headers.cookie??'')?{user,session}:null);
 if(p.endsWith('/sign-out'))return send({success:true},200,{'set-cookie':'better-auth.session_token=; Path=/; Max-Age=0'});
 if(p==='/api/check-ins/settings')return send({checkInTime:'evening',fluidUnit:'L',fields:[{id:'energy',label:'Energy',kind:'score',scoreLabels:['Empty','Low','Okay','Good','Great'],unit:null,position:0}],recentTags:[],faces:['1','2','3','4'],limits:{tags:20,tag:30,note:240,number:999999.99}});
 if(p==='/api/check-ins/progress')return send({date,checkIns:1,note:null,patterns:{status:'collecting',days:1,needsDays:28,windowDays:90,dateCounts:true,readingDays:0,needsReadingDays:12,found:[],evidenceLink:'/research'}});
 const m=p.match(/^\/api\/check-ins\/(\d{4}-\d\d-\d\d)$/);
 if(m){const d=m[1];
  if(q.method==='PUT'){const a=JSON.parse(b).answers;days[d]={date:d,revision:'r'+(++rev),updatedAt:new Date().toISOString(),answers:Object.fromEntries(Object.entries(a).map(([k,v])=>[k,{kind:'score',score:v}]))};return send({date:d,revision:days[d].revision});}
  if(q.method==='DELETE'){delete days[d];return send({});}
  return send({date:d,checkIn:days[d]??null,prompts:[]});}
 if(p==='/api/today')return send({date,latestMetricsDate:null,metrics:null,readiness:{tone:'none',headline:'No score',detail:'',versusMedian:null,score:null},vitals:{hrv:null,restingHeartRate:null,sleepMinutes:null},checkIn:days[date]?{...days[date],summary:'Energy'}:null,prompts:[]});
 send({error:'none'},404);
});}).listen(8099,()=>console.log('up'));
